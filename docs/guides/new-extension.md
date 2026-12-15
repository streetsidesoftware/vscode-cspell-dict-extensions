# Creating an extension

<!--
audience: technical contributor
kind: guide
level: comfortable with basic git and a terminal; doesn't read or write code
-->

> [!NOTE]
>
> For contributors who can fork the repo and follow terminal steps. No coding needed.

## What an extension does

An extension adds a dictionary or a parser to Code Spell Checker.

- A **dictionary extension** adds words, such as Swedish or medical terms, so Code Spell Checker accepts them.
- A **parser extension** tags the parts of a document, such as comments, strings and identifiers, so users can choose
  which parts to spell check.

VS Code users install an extension from the Marketplace.

## How an extension works

An extension includes a published package and tells Code Spell Checker where to find it. Dictionaries come from
[cspell-dicts](https://github.com/streetsidesoftware/cspell-dicts#all-dictionaries), and parsers from
[cspell-parsers](https://github.com/streetsidesoftware/cspell-parsers).

## How to find dictionaries and parsers

In a clone of this repository, list the packages, with the extension that already includes each one:

```sh
npm run list:packages -- thai        # the packages that match the word thai
npm run list:packages -- gaelic irish --any   # the packages that match either word
npm run list:packages -- --missing   # the packages no extension includes yet
```

With several words, a package must match every word, unless you add `--any`. `--json` prints JSON.

## Create an extension

<!--- @@inject: ../templates/package-must-be-published.md --->

The package must be published first. To create a dictionary, see
[Creating a dictionary](https://github.com/streetsidesoftware/cspell-dicts/blob/main/docs/guides/new-dictionary.md) in
cspell-dicts. To create a parser, see
[Adding a parser package](https://github.com/streetsidesoftware/cspell-parsers/blob/main/docs/guides/new-parser-package.md)
in cspell-parsers.

<!--- @@inject-end: ../templates/package-must-be-published.md --->

<!--- @@inject: ../templates/prerequisites.md#values-file=:../../package.json --->

You need:

- [git](https://git-scm.com)
- [VS Code](https://code.visualstudio.com)
- [Node.js](https://nodejs.org) `>=24.11.0`

<!--- @@inject-end: ../templates/prerequisites.md#values-file=:../../package.json --->

Follow these steps in order:

1. **Install.** Fork and clone the repository. Then, in its root, run `npm ci`, then `npm run setup`.

2. **Run the generator.** It asks a few questions, then creates the extension.

   ```sh
   npm run create:extension
   ```

   | Question                         | What to answer                                                                                                                                                                                                                                                                                                    |
   | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Dictionaries or parsers?         | **Dictionaries** for a language or a topic, such as Swedish or medical terms. **Parsers** for a programming language.                                                                                                                                                                                             |
   | Packages without an extension    | Check the dictionaries or parsers to include, with Space, then press Enter. The list leaves out the packages that already have an extension, ship with cspell, aren't published or are deprecated.                                                                                                                |
   | Extension name                   | A short lowercase name in English, such as `swedish`. It becomes the folder `extensions/swedish/`. The suggestion comes from the first package's name.                                                                                                                                                            |
   | Friendly name                    | The name shown in VS Code and the Marketplace, such as `Swedish`. Press Enter to accept the suggestion.                                                                                                                                                                                                           |
   | What kind of extension?          | **Natural Language** for a language such as Swedish, which users enable in their settings. **Word List** for a set of terms, such as medical terms or Vim's keywords. The suggestion is usually right. Not asked for a parser.                                                                                    |
   | Locale that enables the language | The language code users add to Code Spell Checker's `cSpell.language` setting, such as `sv-SE`. Natural languages only.                                                                                                                                                                                           |
   | Name of … in its command titles  | Only when the extension has several languages, such as Serbian in Cyrillic and Latin script. Each language gets its own commands to enable and disable it. The name goes in the titles of those commands. Accept the suggestion.                                                                                  |
   | Native name                      | The language's name in that language, such as `svenska`. Natural languages only.                                                                                                                                                                                                                                  |
   | Marketplace description          | One sentence for the VS Code Marketplace. Parsers only.                                                                                                                                                                                                                                                           |
   | Sample file                      | Word lists and parsers only. A file with some of the dictionary's words, or code the parser tags. For a dictionary that's enabled only for some file types, use one of those types, such as a `.clj` file for Clojure. Press Enter for a starter `samples/sample.md`. The checks fail until you replace its text. |
   | Wikipedia article for the sample | Natural languages only. Press Enter for Seattle, or name another article, in English or the language. Then add more articles, or press Enter to finish. Each article becomes its own sample file, such as `samples/seattle.md`.                                                                                   |

   The generator needs a network connection. It lists the packages, fetches the Wikipedia articles and installs the
   packages.

   For a natural language, the generator fetches the articles you named from that language's Wikipedia, with their
   source and license.

   The generator then creates `extensions/<name>/` with all of the extension's files. It installs the dictionaries or
   parsers, which can take a minute or two. It ends with **Created extensions/<name>** in green.

   If you already know every answer, the [generator README](../../extension-tools/README.md#create-an-extension) shows
   how to give them as options.

3. **Review `README.md`.** It becomes the extension's page on the VS Code Marketplace. The generator writes a complete
   README. Add anything users should know, such as where the words come from. Don't edit the sections between the
   `<!--- @@inject … --->` comments. They're filled in for you.

4. **Give it an icon of its own.** The generator adds the icon that most of the extensions share. The VS Code
   Marketplace has rejected new extensions with that icon, because it's too similar to an existing one. Replace
   `images/SpellCheck.png` in the extension's folder, and keep the file name.

   - **Format:** a PNG file of 960 x 960 pixels, with a transparent background.
   - **Design:** use the layout of the two icons linked below, not the generated one. They have the same green circle,
     but a smaller word "Spell" and check mark, which leaves room for a white symbol between them.
   - **Symbol for a natural language:** its short language code in a speech bubble, such as `bn` in the
     [Bengali icon](../../extensions/bengali/images/SpellCheck.png). Avoid flags, and maps that could be politically
     sensitive.
   - **Symbol for a word list or a parser:** a picture of its topic, as in the
     [Medical Terms icon](../../extensions/medical-terms/images/SpellCheck.png).
   - **Check it at 32 x 32 pixels.** VS Code shows icons small in its list of extensions. You should still recognize the
     symbol.
   - **If you can't make an icon,** keep the generated one and say so in your pull request.

5. **Try it in VS Code.** Open the extension's folder:

   ```sh
   code extensions/<name>
   ```

   Or open the folder with **File > Open Folder**.

   Choose **Run > Start Debugging** with the `Launch Extension` configuration. It opens a new VS Code window with the
   extension installed.

   ![Debug extension](../../images/debug-extension.png)

6. **Check the samples.** In the new window, open each file in `samples/`. A squiggly line marks a word the dictionary
   doesn't know. To list them all at once, run this in a terminal, in the extension's folder:

   ```sh
   npm run test:cspell
   ```

   It prints each unknown word with its file and line. Fix each one in the sample itself:
   - **A real word the dictionary lacks:** add it to a `cspell:words` comment at the end of the sample. The spell check
     then accepts it. Also ask for it in cspell-dicts. See
     [Adding words](../../CONTRIBUTING.md#adding-words-to-a-language-dictionary).
   - **A name or a word that isn't real,** such as a place name: add it to a `cspell:ignore` comment at the end of the
     sample. The spell check then skips it.
   - **Or delete the sentence** from the sample.

   For example, the last lines of a Markdown sample:

   ```markdown
   <!--- cspell:words Seattleites --->
   <!--- cspell:ignore Siatail Snohomish --->
   ```

   Markdown hides these comments on the page. In a code file, use the language's line comment instead, such as
   `// cspell:words` or, in Lisp, `; cspell:ignore`.

   The generator also writes `samples/cspell.json`. For a natural language, it enables the language for the samples.
   Keep that setting.

7. **Send your extension to the maintainers.**
   - Commit the new `extensions/<name>/` folder. Push it to your fork.
   - On GitHub, open a pull request from your fork. See
     [Creating a pull request from a fork](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork).
   - Title it `feat: add <Language> extension`, such as `feat: add Thai extension`.

   The pull request runs the checks. To run them first:

   ```sh
   npm run check:extension -- <name>
   ```

   After the pull request is merged, the maintainers add the extension to the lists and release it. You don't need to do
   anything else.
