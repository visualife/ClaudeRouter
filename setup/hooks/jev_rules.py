#!/usr/bin/env python3
"""UserPromptSubmit hook: route the prompt to at most one skill to call, plus up to two to mention.

Stage 1: Jev scores each ~/.claude/routing/*.md table.
Stage 2: Jev scores the rows of the tables that cleared THRESHOLD.
Output: one short hint (<= MAX_CHARS) or nothing:
  - score >= CALL_AT    -> "call Skill X first" (one skill, once per session)
  - score >= SUGGEST_AT -> "possibly relevant, do not load unless needed"
  - user-only skills (disable-model-invocation) -> "suggest /name to the user", never a call
Rows whose skill cannot be reached at all (plugin off, not on disk) are dropped and logged
to ~/.claude/routing/_dropped.log.

`--restore` is a no-op: Claude Code re-attaches invoked skills itself after a compaction.
Fails open: any error/timeout/missing key -> print nothing, exit 0.
Env: TYPESAFE_API_KEY (required), JEV_MOCK=<response.json> (skip the network, for tests).
"""
import glob, hashlib, json, os, pathlib, re, sys, tempfile, time, urllib.request

URL = "https://api.typesafe.ai/v1/systemone"
THRESHOLD = 0.35     # stage 1: a routing table is worth scoring row by row
CALL_AT = 0.70       # stage 2: tell Claude to call the skill
SUGGEST_AT = 0.45    # stage 2: mention the skill, do not load it
MAX_SUGGEST = 2
MAX_CHARS = 600
MIN_PROMPT = 25      # shorter prompts are follow-ups ("yes, go ahead"): Jev sees no conversation, so skip them
SKIP_PREFIX = ("/", "!", "#")  # slash commands, bash mode, memory notes: not requests to route
TIMEOUT = 2
HOME = pathlib.Path.home()
CLAUDE = HOME / ".claude"
ROUTING = CLAUDE / "routing"
LOG = CLAUDE / "hooks" / "jev.log"
DROPPED = ROUTING / "_dropped.log"
TMP = pathlib.Path(tempfile.gettempdir())
# shipped with Claude Code or synced from claude.ai: not on disk under ~/.claude
BUILTIN = {"loop", "schedule", "init", "security-review", "claude-api", "run", "update-config",
           "keybindings-help", "simplify", "code-review", "fewer-permission-prompts", "plugin-authoring",
           "dataviz", "artifact-design", "artifact-diagramming", "artifact-capabilities", "claude-in-chrome"}
DISABLED_TABLES = []
PRIORITY_ROWS = set()  # rows whose trigger cell ends with {priority}: ranked above plain rows
PRIORITY_BONUS = 0.2
SKILL_TOKEN = re.compile(r"^[a-z0-9][\w.-]*(:[\w.-]+)?$", re.I)


def log(msg):  # never the prompt text
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%dT%H:%M:%S") + " " + msg + "\n")


def frontmatter(path):
    try:
        text = open(path, encoding="utf-8", errors="ignore").read(3000)
    except OSError:
        return "", False
    m = re.match(r"^---\s*\n(.*?)\n---", text, re.S)
    fm = m.group(1) if m else ""
    name = re.search(r"^name:\s*(.+)$", fm, re.M)
    return (name.group(1).strip().strip("\"'") if name else ""), bool(
        re.search(r"^disable-model-invocation:\s*true", fm, re.M))


def project_roots(cwd):
    """Every folder from cwd up to HOME (excluded) that holds .claude, outermost first so the nearest wins."""
    found = []
    if cwd:
        here = pathlib.Path(cwd)
        for d in (here, *here.parents):
            if d == HOME:
                break
            if (d / ".claude").is_dir():
                found.append(d)
    return found[::-1]


def skill_index(projects=()):
    """(callable names, {name: reason} for known-but-not-callable). Cached on config mtimes."""
    watch = [CLAUDE / "settings.json", CLAUDE / "plugins" / "installed_plugins.json", CLAUDE / "skills"]
    watch += [pathlib.Path(p) for p in glob.glob(str(CLAUDE / "skills" / "*" / "SKILL.md"))]  # dir mtime misses frontmatter edits
    watch += [pathlib.Path(p) for p in glob.glob(str(CLAUDE / "plugins" / "synced" / "*"))]  # bucket mtime: synced plugins added/removed
    locals_ = [d / ".claude" for d in projects]
    settings = [c / n for c in locals_ for n in ("settings.json", "settings.local.json")]
    watch += settings
    for local in locals_:
        watch += [local / "skills"]
        watch += [pathlib.Path(p) for p in glob.glob(str(local / "skills" / "*" / "SKILL.md"))]
    key = hashlib.md5("|".join([str(d) for d in projects] + [f"{p}:{p.stat().st_mtime}" for p in watch if p.exists()]).encode()).hexdigest()
    cache = TMP / (f"jev_skill_index_{hashlib.md5(str(projects[-1]).encode()).hexdigest()[:8]}.json" if projects else "jev_skill_index.json")
    if cache.exists():
        c = json.loads(cache.read_text(encoding="utf-8"))
        if c.get("key") == key:
            return c["ok"], c["off"]
    enabled = json.loads((CLAUDE / "settings.json").read_text(encoding="utf-8")).get("enabledPlugins", {})
    for f in settings:  # project settings override user settings, local last
        if f.exists():
            enabled.update(json.loads(f.read_text(encoding="utf-8")).get("enabledPlugins", {}))
    ok, off = {}, {}

    def add(name, dmi, plugin_on=True, plugin=""):
        if not plugin_on:
            off[name] = f"plugin off ({plugin})"
        elif dmi:
            off[name] = "disable-model-invocation"
        else:
            ok[name] = True

    own = glob.glob(str(CLAUDE / "skills" / "*" / "SKILL.md"))
    for local in locals_:
        own += glob.glob(str(local / "skills" / "*" / "SKILL.md"))
    for p in own:
        d = pathlib.Path(p).parent
        fname, dmi = frontmatter(p)
        add(d.name, dmi)
        if fname and fname != d.name:
            add(fname, dmi)
    for p in glob.glob(str(CLAUDE / "skills" / "*" / "skills" / "*" / "SKILL.md")):  # nested pack, e.g. gsap-skills
        d = pathlib.Path(p).parent
        add(f"{d.parent.parent.name}:{d.name}", frontmatter(p)[1])

    ip = json.loads((CLAUDE / "plugins" / "installed_plugins.json").read_text(encoding="utf-8")).get("plugins", {})
    roots = [(k, i["installPath"]) for k, insts in ip.items() for i in insts
             if i.get("installPath") and (i.get("scope", "user") == "user" or (
                 i.get("projectPath") and pathlib.Path(i["projectPath"]) in projects))]
    synced = CLAUDE / "plugins" / "synced"  # layout: synced/<bucket>/<plugin>.meta.json, one level below the old glob
    for meta in glob.glob(str(synced / "*.meta.json")) + glob.glob(str(synced / "*" / "*.meta.json")):
        root = meta[:-len(".meta.json")]
        roots.append((os.path.basename(root).split("~")[0] + "@synced", root))
    for k, root in roots:
        pj = next((p for p in (os.path.join(root, ".claude-plugin", "plugin.json"), os.path.join(root, "plugin.json"))
                   if os.path.exists(p)), None)
        try:
            ns = json.load(open(pj, encoding="utf-8")).get("name") if pj else None
        except Exception:
            ns = None
        ns = ns or k.split("@")[0]
        on = enabled.get(k, k.endswith("@synced")) is True  # a synced plugin loads unless set to false
        for p in glob.glob(os.path.join(root, "**", "SKILL.md"), recursive=True):
            add(f"{ns}:{os.path.basename(os.path.dirname(p))}", frontmatter(p)[1], on, k)
    cache.write_text(json.dumps({"key": key, "ok": ok, "off": off}), encoding="utf-8")
    return ok, off


def tables(projects=()):
    """{table: (description, [(row_id, trigger, [skill tokens])])}"""
    out = {}
    files = [(p.stem, p) for p in sorted(ROUTING.glob("*.md"))]
    for n, d in enumerate(projects):
        files += [(f"project{n}-{p.stem}", p) for p in sorted((d / ".claude" / "routing").glob("*.md"))]
    for stem, p in files:
        text = p.read_text(encoding="utf-8")
        m = re.search(r"^description:\s*(.+)$", text, re.M)
        desc = m.group(1).strip().strip("\"'") if m else stem
        if re.search(r"^disabled:\s*true", text, re.M):  # whole table switched off; logged by main()
            DISABLED_TABLES.append(stem)
            continue
        rows = []
        for i, line in enumerate(text.splitlines()):
            if not line.lstrip().startswith("|"):
                continue
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if len(cells) < 2 or set(cells[0]) <= set("-: ") or cells[0].lower() in ("intent", "intention", "commande", "library"):
                continue
            toks = [t for t in re.findall(r"`([^`]+)`", " ".join(cells[1:])) if SKILL_TOKEN.match(t)]
            if toks:
                rid, trig = f"{stem}#{i + 1}", cells[0]
                if "{priority}" in trig:
                    PRIORITY_ROWS.add(rid)
                    trig = trig.replace("{priority}", "").strip()
                rows.append((rid, trig, toks))
        out[stem] = (desc, rows)
    return out


def resolve(rows, ok, off):
    """live rows are (row_id, trigger, skill, user_only). A user-only skill is kept: it can be suggested."""
    live, dropped = [], []
    for rid, trig, toks in rows:
        skill = next((t for t in toks if t in ok or t in BUILTIN or t.startswith("anthropic-skills:")), None)
        locked = next((t for t in toks if off.get(t) == "disable-model-invocation"), None)
        if skill:
            live.append((rid, trig, skill, False))
        elif locked:
            live.append((rid, trig, locked, True))
        else:
            dropped.append((rid, f"{toks[0]}: {off.get(toks[0], 'name not on disk')}"))
    return live, dropped


def log_dropped(dropped):
    if not dropped:
        return
    sig = hashlib.md5(json.dumps(sorted(dropped)).encode()).hexdigest()
    mark = TMP / "jev_dropped_sig.txt"
    if mark.exists() and mark.read_text() == sig:
        return  # same dead set as last time: don't repeat it
    mark.write_text(sig)
    with open(DROPPED, "a", encoding="utf-8") as f:
        stamp = time.strftime("%Y-%m-%dT%H:%M:%S")
        for rid, why in sorted(dropped):
            f.write(f"{stamp} {rid} {why}\n")


def ask(prompt, questions):
    if os.environ.get("JEV_MOCK"):
        return json.load(open(os.environ["JEV_MOCK"], encoding="utf-8"))
    body = {"state": prompt[:4000], "model": "jev-latest", "questions": questions}
    req = urllib.request.Request(URL, json.dumps(body).encode(), {
        "Authorization": "Bearer " + os.environ["TYPESAFE_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.load(r)


def noul(name, desc, question):
    return {"type": "noul", "instructions": {"rule": {"name": name, "description": desc}, "question": question}}


def seen_file(sid):
    return TMP / f"jev_seen_{re.sub(r'[^A-Za-z0-9_-]', '', sid)}.json"


def load_seen(sid):
    """Skills already named in this session: a loaded skill stays in context, so it is never ordered twice."""
    try:
        return set(json.loads(seen_file(sid).read_text(encoding="utf-8"))) if sid else set()
    except Exception:
        return set()


def emit(event, text):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": event, "additionalContext": text}}))


def main():
    data = json.load(sys.stdin)
    sid = data.get("session_id") or ""
    if "--restore" in sys.argv:
        return  # no-op, kept so the old SessionStart entry does not fail
    prompt = (data.get("prompt") or "").strip()
    if len(prompt) < MIN_PROMPT or prompt.startswith(SKIP_PREFIX):
        return
    projects = project_roots(data.get("cwd"))
    ok, off = skill_index(projects)
    live, dropped = {}, []
    for name, (desc, rows) in tables(projects).items():
        lv, dr = resolve(rows, ok, off)
        dropped += dr
        if lv:
            live[name] = (desc, lv)
    dropped += [(f"{n}#*", "table disabled: true") for n in DISABLED_TABLES]
    log_dropped(dropped)
    if not live:
        return
    t = time.time()
    r1 = ask(prompt, {n: noul(n, d, "Is following `rule` relevant to completing this request?") for n, (d, _) in live.items()})
    picked = [n for n, a in r1["answers"].items() if n in live and a["noul"] >= THRESHOLD]
    if not picked:
        log(f"tables=none latency={time.time() - t:.2f}s")
        return
    rows = {rid: (trig, skill, user_only) for n in picked for rid, trig, skill, user_only in live[n][1]}
    r2 = ask(prompt, {rid: noul(trig, f"{trig} -> skill {skill}", "Does this request match `rule`, so this skill should handle it?")
                      for rid, (trig, skill, _) in rows.items()})
    scored = sorted(((a["noul"] + (PRIORITY_BONUS if rid in PRIORITY_ROWS else 0), rid) for rid, a in r2["answers"].items()
                     if rid in rows and a["noul"] >= SUGGEST_AT), reverse=True)
    seen = load_seen(sid)
    call, suggest, ask_user, used = None, [], [], set()
    for score, rid in scored:
        trig, skill, user_only = rows[rid]
        if skill in seen or skill in used:
            continue
        if user_only:
            if len(ask_user) < MAX_SUGGEST:
                ask_user.append(skill)
                used.add(skill)
        elif call is None and score >= CALL_AT:
            call = (skill, trig)
            used.add(skill)
        elif len(suggest) < MAX_SUGGEST:
            suggest.append(skill)
            used.add(skill)
    log(f"tables={','.join(picked)} scores={','.join(f'{rid}:{sc:.2f}' for sc, rid in scored[:5])} "
        f"call={call[0] if call else ''} suggest={','.join(suggest)} user_only={','.join(ask_user)} latency={time.time() - t:.2f}s")
    if not used:
        return
    parts = ["ROUTING hint (from a classifier that saw only this prompt, not the conversation)."]
    if call:
        parts.append(f'If the main deliverable is "{call[1]}", call the Skill tool with skill="{call[0]}" first; otherwise skip it.')
    if suggest:
        parts.append("Possibly relevant, do not load unless the task needs it: " + ", ".join(suggest) + ".")
    if ask_user:
        parts.append("User-only, never call: tell me in one line that " + ", ".join("/" + s for s in ask_user) + " would fit.")
    text = " ".join(parts)
    if len(text) > MAX_CHARS:
        text = text[:MAX_CHARS - 1].rstrip() + "…"
    if sid:
        seen_file(sid).write_text(json.dumps(sorted(seen | used)), encoding="utf-8")
    emit("UserPromptSubmit", text)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        try:
            log(f"error={type(e).__name__}")
        except Exception:
            pass  # fail open
