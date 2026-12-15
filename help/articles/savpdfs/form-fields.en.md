---
title: Make the fields of a form
summary: Add, move, change and delete the fields of a PDF form.
category: create
order: 90
keywords: make a form, fields, form, check box, drop-down, signature field, required
---

With the edit mode you can turn a PDF into a form to fill in, or change the fields of a form already there.

## Add a field

1. Open the PDF and press [[edit]].
2. Press [[icon:form|Form]] in the toolbar and choose the kind of field:
   - **Text field**
   - **Multi-line text**
   - **Check box**
   - **Radio buttons**
   - **Drop-down menu**
   - **List**
   - **Signature field**
3. Draw the field on the page by dragging (or press where it goes).
4. The window **New field** opens: fill in the properties and confirm.

## The properties of a field

![The properties of a field](img:savpdfs/form-field-props "The window of the properties of a field")

- **Name**: unique in the document; it is what the data of the form is called.
- **Options**: for radio buttons, drop-down menus and lists, one per line.
- **Value** (or **Chosen option**, or **Ticked**): what the field holds at the start.
- **Font size**: 0 means it fits the field.
- **Required** and **Read-only**.

## Change, move, delete

1. Press [[icon:form|Form]] → **Choose fields**.
2. Press a field to choose it: drag it to move it, its corners to resize it.
3. A double click (or [[key:Enter]], or **Properties** in the strip) opens its properties.
4. [[delete]] in the strip deletes it. If the same field is in several places of the document, SavPdfs asks first and deletes all of them.

> [!note]
> Buttons of a form can be moved, not changed. The options of radio buttons already on the page cannot be changed.

Every change is a step you can undo with [[undo]]. Save as usual with [[save]] (see [Edit a PDF](help:savpdfs/edit-mode)).

## Common errors

- **A field with this name is already in the document.**: choose another name.
- **Give the field a name.**: the name cannot be empty.
- **Write at least one option.**: for radio buttons, drop-down menus and lists.
- **This PDF has an XFA form only…**: the fields of an XFA form cannot be edited here.

To fill in the form see [Fill in a PDF form](help:savpdfs/fill-forms).
