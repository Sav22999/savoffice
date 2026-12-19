---
title: Connect shapes with connectors
summary: Draw connectors between shapes, from the dots or with the Connector tool, move their ends and write a label on them.
category: create
order: 30
keywords: connector, arrow, line, connect, link, label, head
---

Connectors are the lines and arrows between shapes. They stay attached: when you move a shape, its connectors follow it.

## From the dots of a shape

This is the quickest way.

1. Move the pointer over a shape (on phones and tablets: select it). Four dots appear, one on each side.
2. Drag a dot:
   - **onto another shape**: it connects them. If you let go near the middle of a side, the connector attaches to that side; elsewhere it attaches to the nearest side, and changes side by itself when you move the shapes;
   - **onto empty space**: a copy of the shape appears there, already connected, ready for its text.

![The four dots of a shape](img:savdiagrams/connector-dots "The pointer on a shape: one dot on each side, to drag to connect it")

> [!tip]
> This way you build a flowchart in a few gestures: shape, drag the bottom dot, type, again.

## With the Connector tool

1. Press [[icon:connector|Connector]] in the toolbar ([[key:Alt+Shift+C]]). The hint *Drag from a shape to another one.* appears.
2. Drag from one shape to the other. The target shape lights up when the connector can attach to it.
3. If you start or end on empty space, that end stays free, at a point of the sheet.

After the connector the tool goes back to **Select**, unless you switched on [[menu:Settings > Diagrams > Keep the tool]].

## Move an end

1. Click the connector to select it: two circles appear at its ends (filled when they are attached to a shape).
2. Drag a circle onto another shape, onto another side of the same shape, or onto empty space to leave it free.

On a **lifeline** (UML sequence) messages attach at the height you choose, and keep it when you move the lifeline.

## Write a label

1. Double-click the connector (or select it and press [[key:Enter]]).
2. Type the label, for example *yes* or *no*.
3. Press [[key:Esc]] or click elsewhere.

You change the size of the label in the panel of the connector, in [[icon:line-style|Line]] → **Size of the label**.

## The look they have

A new connector is **Elbow**, with an arrow at the end, or it takes the style you used last. To change route, heads, colour and line see [The style of connectors](help:savdiagrams/connector-style).

## Delete a connector

Select it and press [[delete]] in the panel or [[key:Delete]]. When you delete a shape, the connectors attached to it go too.
