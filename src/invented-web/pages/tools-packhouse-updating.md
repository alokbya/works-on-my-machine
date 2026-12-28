---
format: 1
address: packhouse.example/help/updating
kind: documentation
title: How to update a package
author: Packhouse
date: 2015-07-30
usefulness: helpful
foundBy:
  - how to update a package
  - pack update command
  - packages.config version
  - error PACK02 There is no folder packages
---
A package is code that somebody else wrote and gave a number. Your project names the package and the number, and your build does the rest.

## With a command

```text
pack list
pack show Rungs
pack update Rungs
```

`pack list` shows what your solution uses and if there is something newer. `pack show` has the versions and the release notes of one package. `pack update` takes the newest version. If you want another one, put it at the end, such as `pack update Rungs 1.4.2`. That's also how you go back.

## In Lanternworks Studio

Open the **Packages** tab, on the left next to Git. Choose a version, and press the button.

## By hand

It's text, so you can also type it. The number is in two files of each project, and in the second one twice:

- `packages.config` says which version to fetch
- the `.csproj` file says which file to use, and the folder has the version in its name

If they don't agree, the build stops:

```text
error PACK02: There is no folder packages\Rungs.1.4.2, because packages.config asks for Rungs 2.1.0.
```

A number that nobody has ever released gives you `PACK01`, and a list of those that exist.

## What we don't update

Your code. A new version can have other names, or the same names with other habits. The first kind doesn't compile, or it gives you a warning. The second kind is quiet. So before you update, run your tests, and look at them once while they are green. Then read the release notes, update, and run them again.

Every version stays here forever, also the bad ones. Committed is committed.
