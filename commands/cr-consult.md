---
description: "ClaudeRouter: ask an Opus or Fable consultant one question (default opus, effort medium unless named); the main thread writes the brief"
argument-hint: "[opus|fable] [low|medium|high|xhigh] <question>"
disable-model-invocation: true
---
[cr-cmd] cr-consult $ARGUMENTS

Print the ClaudeRouter reply that replaces this text verbatim and do nothing else. If you still see the "[cr-cmd]" line above, the ClaudeRouter hook did not run in this session: say "/cr-consult could not run here: the ClaudeRouter hook is not loaded" and stop.
