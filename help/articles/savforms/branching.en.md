---
title: Branching: different questions by the answer
summary: Send who answers to another page, or to the end, depending on a choice or after a page.
category: create
order: 50
keywords: branching, logic, skip, jump, go to section, conditional, path, route
---

A form with several pages can skip some of them: by the answer to a choice, or always after a page. The template
**Survey with branches** shows an example.

First split the form into pages with [[icon:rows-3|New page]] ([Pages, texts and pictures](help:savforms/pages-text-pictures)).

## By the answer to a choice

1. Open a **One choice** or **Dropdown** question.
2. Press [[more]] at its foot → [[icon:git-branch|Go to a section by the answer]].
3. Beside every option, choose where it leads:
   - **Go on to the next section**;
   - **Go to «…»**, one of the pages further down;
   - **Submit the form**: the form ends there, and **Next** becomes **Send**.

![Options that lead to different pages](img:savforms/branching-options "Each option with the page it leads to")

The question then shows the badge [[icon:git-branch|Goes to a section by the answer]]. Press the same item in [[more]]
again to switch it off.

## After a page

Every **New page** has **After this section** at its foot: **Go on to the next section**, **Go to «…»** or **Submit
the form**. It is where the page leads when no choice of the page sends elsewhere.

## Good to know

- A page can only lead to pages **further down**, never back: the paths cannot go in circles.
- If a page has more than one branching question, the first one answered decides.
- **Back** takes who answers to the page they really came from.
- Answers of the pages skipped are not asked for, even if those questions are required.

Try it with [[preview]] before sending the link.
