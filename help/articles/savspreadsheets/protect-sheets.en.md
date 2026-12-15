---
title: Protect sheets and cells
summary: Decide who sees and who edits each sheet, hide a sheet from some people, and protect cells so that only some can change them.
category: share
order: 20
keywords: protect, protected cells, lock cells, sheet permissions, hide sheet, read only, protected range
---

These are rules of the owner, on top of those of [sharing](help:savspreadsheets/share). Share the spreadsheet first: the rules are about the people who have access.

## Who can see and edit a sheet

1. Right-click the tab of the sheet and choose **Who can see and edit this sheet** (or [[menu:⋮ > Who can see and edit this sheet]] for the open sheet).
2. For each person choose what they can do *on this sheet*: **As the file** (the permission they have on the whole spreadsheet), **Write**, **Comment**, **Read only** or **Hidden**.
3. **Everybody else** applies to whoever has no rule of their own, and to anyone with the link.
4. Press **Save**.

**Hidden**: for that person the sheet does not exist; they do not see it nor get its comments. A formula that reads a sheet hidden for someone shows them its last saved result.

On a sheet they can only look at, a person sees **View only** in the bar at the bottom.

## Protected cells

![Protect a range](img:savspreadsheets/protect-range "What to protect and for whom")

Protected cells can be changed only by the owner and the people chosen; for the others they are read only, and look hatched.

1. Choose the cells, right-click and press **Protect these cells** (or **Protect all but these cells**, to protect the whole sheet leaving those free). **Protect a range** opens.
2. **What to protect**: **These cells** or **All but these**; check the **Range** and add a **Description (optional)**.
3. **For whom**:
   - **Everybody, with exceptions**: tick in **Who else can change them** the people who can anyway;
   - **Only some people**: tick in **Who cannot change them** the people blocked.
4. Press **Save**, then **Save** in the **Protected cells** window.

All the ranges of a sheet are in **Protected cells** (right click on the tab): [[edit]] to change one, [[delete]] to remove it, **Protect a range** to add one. Who tries to write in a protected cell reads **These cells are protected: only some people can change them.**

> [!note]
> You, the owner, can always change everything. When a spreadsheet has rules, only the owner sees its versions. A lock on the tab marks the sheets with rules.
