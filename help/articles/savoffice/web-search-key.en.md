---
title: Search pictures and videos on the whole web
summary: With a key of your own, Insert media also searches Brave Search and YouTube, in every app. How to get the key, step by step.
category: features
order: 11
keywords: google, bing, brave, youtube, search images, search videos, api key, key, web search, pictures from the web, insert media
---

Some apps already search **free pictures** (Openverse, Wikimedia Commons), without setting anything. If you want **the whole web** too, add a key of your own: you do it once, and the search shows in [Insert media](help:savoffice/insert-media) in every app.

## Google, Bing and what is in their place

Search engines open their search to other programs only with a personal key, and two of them no longer give one:

- **Bing** closed its search service on 11 August 2025 ([Microsoft’s notice](https://learn.microsoft.com/en-us/lifecycle/announcements/bing-search-api-retirement));
- **Google** gives no new keys to search pictures, and the old ones stop on 1 January 2027 ([Google’s page](https://developers.google.com/custom-search/v1/overview)).

So SavOffice uses the two services that still give keys:

| Service | What it finds | What it costs |
|---|---|---|
| **Brave Search** | pictures of the whole web, videos of YouTube and Vimeo | 5 dollars per 1,000 searches; every month the first 5 dollars are free. It asks for a card |
| **YouTube** (Google) | videos of YouTube | free, without a card, up to 100 searches a day |

You can add one or both. The prices are those of December 2026: always check the [prices of Brave](https://api-dashboard.search.brave.com/documentation/pricing) and the [limits of YouTube](https://developers.google.com/youtube/v3/determine_quota_cost).

## Open the window of the keys

1. Open [[settings]] in any app and go to [[account]].
2. Next to **Picture and video search** press **Set up**.

![Picture and video search](img:savoffice/web-search-key "The Picture and video search window, with Brave Search and YouTube")

## The key of Brave Search

1. Make an account on [Brave Search API](https://api-dashboard.search.brave.com/register) and confirm your email address.
2. Open the [page of the plans](https://api-dashboard.search.brave.com/app/subscriptions/subscribe), choose the **Search** plan and add the card.
3. Open [API Keys](https://api-dashboard.search.brave.com/app/keys), press **Add API Key**, give it a name (for example “SavOffice”) and copy the key.
4. In SavOffice, next to **Brave Search**, press **Add**, paste the key and press **Try and save**.

> [!warning]
> Beyond the free 5 dollars Brave charges your card. Keep an eye on the use in your Brave account. Each search in SavOffice counts as one; pressing **Try and save** counts as one too.

## The key of YouTube

1. Sign in to [Google Cloud](https://console.cloud.google.com/projectcreate) with your Google account and create a project, with any name.
2. Open [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), check that your project is chosen at the top, and press **Enable**.
3. Open [Credentials](https://console.cloud.google.com/apis/credentials), choose **Create credentials**, then **API key**, and copy it.
4. If you are asked to restrict it, choose the **YouTube Data API v3** only. Do not restrict it to a website or an app: SavOffice uses it from its server.
5. In SavOffice, next to **YouTube**, press **Add**, paste the key and press **Try and save**.

Google explains it too, in the [first steps of the YouTube Data API](https://developers.google.com/youtube/v3/getting-started).

## Search

1. Open **Insert media** in an app and stay on **Picture**, or go to **Video**.
2. Choose **Brave Search** or **YouTube**. If the app has no search of its own, the box is already there.
3. Type the words and press **Search**. Nothing is searched while you type, so you do not use up searches.
4. Press a result to insert it.

![The results](img:savoffice/web-search-results "The results of Brave Search in Insert media")

Videos are only in [SavPresentations](help:savpresentations/pictures-videos), the app that can show them: they play from YouTube or Vimeo and are not copied. Pictures go in as if they came from your device. If a site does not give the full picture, the small one goes in and a notice says so.

> [!warning]
> What you find on the web may be **protected by copyright**. Before you publish or share it, check on its site that you may use it. The free pictures, instead, always say their licence.

## Who sees what

- The key is kept encrypted in your account and is never shown whole again: you see only its last four characters.
- The words you search go from our server to Brave or Google with your key, without your name or your IP address. SavOffice does not keep searches or results.
- Adult results are left out.
- The [Terms of YouTube](https://www.youtube.com/t/terms) and [Google’s Privacy Policy](https://policies.google.com/privacy), or [Brave’s privacy notice](https://api-dashboard.search.brave.com/documentation/resources/privacy-notice), apply too.

## Change or remove a key

In the same window press **Change** or **Remove**. Removing it turns the search off in every app; to cancel the key for good, delete it on the site of the service too.

## If it does not work

| Message | What to do |
|---|---|
| **This key is not valid** | copy it again, whole and without spaces |
| **The YouTube Data API v3 is not enabled** | press **Enable** on its page, then wait a few minutes |
| **Its plan does not include the search** | turn on the **Search** plan of Brave |
| **The searches of your plan are over** | wait (for YouTube, the next day) or check the plan |
| **This key is limited** | remove the limit to a site or an app, or allow the YouTube Data API v3 |
