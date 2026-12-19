# Caret Annotations Syntax Highlighter

Syntax highlighting for `.caret` files in VS Code.

A `.caret` file shows the output of a parser, a grammar or a colorizer. It has the source text, with carets under each
annotated part and its labels next to them.

```text
> let s = 'caf&eacute;';
# ^^^ storage.type
#         -^^^^^^^^^^^- string
#                       quote: single
=          café
```

## Features

- Syntax highlighting for `.caret` files, such as `example.ts.caret`.
- Toggle a `//` comment with VS Code's **Toggle Line Comment** command.

![A .caret file with syntax highlighting](https://raw.githubusercontent.com/streetsidesoftware/vscode-cspell-dict-extensions/refs/heads/main/extensions/caret-annotations/images/screen-shot.png)

## Create `.caret` files

These npm packages write them:

- [@streetsidesoftware/caret-annotations](https://github.com/streetsidesoftware/toolbox/tree/main/packages/caret-annotations#readme):
  a library for the output of any parser.
- [@streetsidesoftware/tmlanguage-to-caret](https://github.com/streetsidesoftware/toolbox/tree/main/packages/tmlanguage-to-caret#readme):
  a command and a library for the scopes of a TextMate grammar.

To read or write them by hand, see
[the caret file format](https://github.com/streetsidesoftware/toolbox/blob/main/packages/caret-annotations/docs/format.md).

<!--- @@inject: ../../static/footer.md --->

<br/>

---

<p align="center">
Copyright © 2017-2026 Street Side Software
</p>

<p align="center">
Brought to you by <a href="https://streetsidesoftware.com" title="Street Side Software">
<img width="16" alt="Street Side Software Logo" src="https://i.imgur.com/CyduuVY.png" /> Street Side Software
</a>
</p>

<!--- @@inject-end: ../../static/footer.md --->
