---
title: Subscription page and widget
summary: The link of the subscription page, the widget to put on your website, how to customise them and what people see when they subscribe.
category: share
order: 20
keywords: subscription, subscribe page, sign-up form, widget, form, website, embed, link, QR code, double opt-in, terms
---

Every group has a ready subscription page and a widget, that is the same page in compact form, to put on any website. They work once the [outgoing address](help:savnewsletters/outgoing-address) is set up: until then the page says subscriptions are not open.

## Share the subscription page

1. Open the group and press [[share]] in the bar above its name.
2. Under **Subscription page** press [[copy-link]], or [[icon:external-link|Open]] to see it.
3. Share it anywhere: email, social networks, QR codes.

If the group has several languages, add `&lang=` and the language code to the link (for example `&lang=en`) to open it in that language.

At the foot of the page (not of the widget) whoever opens it finds **Report this group**, for a group that breaks the rules.

![The Share window](img:savnewsletters/links-widget "The people of the group, the link of the subscription page and the unsubscription one")

## Put the widget on your website

Administrators find the widget in [[menu:Settings > Widget for your website]], under the subscription page.

1. Copy the code with [[copy]]: a `div` and a `script`.
2. Paste it in the page of your website where the form should appear. It adapts its height to the content.
3. If you like, add to the `div`:
   - `data-lang="it"` for the language;
   - `data-max-width="480"` for the maximum width in pixels;
   - `data-style="compact"` (`card`, `minimal`, `outline`, `bold`, `compact`) for a look other than the one in the settings.

The widget looks like the **Live preview** of the subscription page just above it. The form lives in a separate frame: your website never sees the addresses typed in it.

## Customise the page and the widget

You need the **Administrator** or **Owner** role.

1. Open [[menu:Settings > Subscription page and widget]].
2. Change what you need. A field left empty uses the default text, translated into the subscriber's language.
   - **Title**, **Introduction**, **Button** and **Message after confirming**;
   - **Main colour**;
   - **Look**: **Card**, **Minimal**, **Outline**, **Coloured** or **Compact**;
   - **Logo**: [[icon:file-up|Upload]] an image (PNG, JPEG, WebP or GIF) or delete it;
   - **Typeface**: Inter + Poppins, Poppins, Montserrat, Open Sans, Source Sans 3, Lora, Playfair Display, System, Georgia or Monospace;
   - **Theme**: **Light**, **Dark** or **Like the device**;
   - **Buttons**: **Round**, **Soft** or **Square**;
   - **Let subscribers choose the language**;
   - **Show the number of subscribers (from 10)**.
3. Look at the **Live preview** next to it: it changes as you type.
4. Press [[save]]: until then the public page does not change.

![The settings of the subscription page](img:savnewsletters/page-settings "The texts, the look, the logo, the typeface and the live preview")

## The terms of the group

In [[menu:Settings > Terms of the group]] write who you are, how you use the addresses and how to contact you, then press [[save]]. The terms are shown on the subscription page with their own checkbox, besides the terms of SavNewsletters. Each subscriber keeps the version they accepted.

## What people see when they subscribe

1. They write their email address and, if the group has several languages and the choice is on, choose the language of the newsletter.
2. They accept the terms of use of SavNewsletters and those of the group, if there are any.
3. They receive a confirmation email, sent from the group's outgoing address.
4. They open the link and press the button to confirm. The link works for 7 days.

![The subscription page](img:savnewsletters/subscribe-page "The subscription page as subscribers see it")

Only from then on is the address among the **Subscribers**; before, it is **To confirm**. Subscriptions not confirmed within 7 days are removed. The pages for subscribers are in English, Italian, French, German, Spanish and Portuguese; for other languages they are in English.
