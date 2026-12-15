---
title: Classes, tables, cards and containers
summary: The shapes that do a little more: UML classes and ER tables in parts, org chart cards with a photo, lifelines, containers and icons.
category: create
order: 70
keywords: UML class, table, ER, primary key, PK, FK, org chart, photo, lifeline, lane, pool, container, swimlane
---

Some shapes of the libraries (see [The shape library](help:savdiagrams/shape-library)) behave in their own way.

## UML classes

**Class**, **Interface** and **Enumeration** are divided in parts: the name, the attributes, the methods.

1. Place a **Class** from the **UML classes** section.
2. Write the text: divide the parts with a line holding only `--`. For example:

   ```
   Order
   --
   + number: int
   + date: Date
   --
   + total(): float
   ```

3. Finish writing: the shape grows by itself, as tall as its parts and as wide as its longest line.

If you changed its height by hand, [[icon:fit|Fit to the text]] in the panel brings it back to the height of the text.

## Database tables (ER)

The **Table** of the **Database (ER)** section has its name on a band at the top and below it one column per line. Write `PK` or `FK` in front of the keys:

```
customer
PK id
name
FK city_id
```

The table grows with its text too, and has [[icon:fit|Fit to the text]]. To connect tables use the **One to one**, **One to many**, **One to zero or many**, **One to zero or one** connectors (crow’s feet).

## Org chart cards

The **Person card** shows the name in bold (the first line of its text), the role under it (the second line), and on the left the initials or a photo.

1. Select a single card.
2. In the panel press [[icon:image|Add a photo]] and choose a picture.
3. The photo is cut square and made smaller, to stay light inside the diagram.

To take it away press [[icon:image-off|Remove the photo]]. To lay out the cards as an org chart see [Org charts and mind maps](help:savdiagrams/trees-and-mind-maps).

![An org chart with person cards](shot:savdiagrams/d1.jpg "An org chart: person cards with their initials, laid out downwards")

## Lifelines

In a **UML sequence**, messages attach to a **Lifeline** at the height where you drop them, on the left or the right, and stay at that height when you move the lifeline.

## Containers

Lanes, pools, network zones, system boundaries, fragments, packages, nodes, lifelines, browser windows, phone screens, rooms and private networks are **containers**:

- when you move a container, it takes along everything that lies wholly inside it;
- a new container goes behind the shapes it covers, so it doesn’t hide them.

> [!tip]
> Want to move only the container, without what is inside? Move the shapes out first, or lock them (see [Align, order, group and lock](help:savdiagrams/arrange)): locked shapes don’t move.

## Icons with their name below

Icons (network devices, person, actor, BPMN events and gateways, milestones…) have their name under the drawing. A connector that leaves from below starts under the name, it doesn’t cross it.

## Other cases

- **Timeline**: the **Time axis** puts one label for each line of its text; several lanes stacked on the same axis make a parallel timeline.
- **Floor plan**: the **Door** opens the **Wall** under it.
- **Electric and electronic**: wires attach at the middle of the left and right sides of the components, where their leads are.
