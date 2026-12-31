# With this file the app has its own permission manifest also while it has no command, so every command
# is refused until a capability grants it. Without it, a build with an empty command list leaves all open.
[default]
description = "Grants no command: a capability lists each `allow-<command>` it wants."
permissions = []
