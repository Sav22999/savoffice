---
title: Face recognition
summary: Where faces are recognised, what the server keeps, the precision, how to check again and how to turn it off.
category: account
order: 20
keywords: face recognition, faces, privacy, biometric, device, server, precision, fingerprint, GDPR
---

Face recognition is on until you turn it off. It works in two steps: **finding** the faces in each photo and **deciding** whose each one is.

## Where it happens

Faces are always **found in your browser**, with an open model (face-api) that SavPhotos itself sends you the first time it is needed (about 12 MB). Each photo is examined by your device while SavPhotos is open: with many photos it takes time, and meanwhile the device works harder.

Who **decides** whose each face is, you choose in [[menu:Settings > Photos > Where faces are recognised]]:

- **Device only (recommended)**: the decision happens in the browser too; the server never compares faces, it only keeps the result. The faces of several photos are compared together, so the same new person is less often split in two. In return the browser downloads the people of your account to compare them (a little more data and battery on phones, with many people).
- **Device and server**: the browser finds the faces, the server decides whose they are by comparing their fingerprints, one photo at a time. Lighter on phones and slow connections, but the same new person is more often split into several people (you can [merge them](help:savphotos/manage-people)).

![The settings of recognition](img:savphotos/settings-recognition "Settings › Photos › Duplicates and people")

## What the server keeps

For each face: **where it is** in the photo, **a small picture of it**, its **numeric fingerprint** (128 numbers describing the features) and **the person** it belongs to. Plus the names you give and the link to SavContacts. Nothing goes to other services, and faces are never compared with those of other accounts. Names and faces are seen only by you.

> [!warning]
> Face data may be biometric data. If you use recognition for something other than your private and family life, you need the consent of the people in the photos. See the SavPhotos privacy notice (the **Privacy** link at the bottom of the page, or in **About SavPhotos** in the menu of your picture on a phone).

## The precision

In **Recognition precision** choose how much a face must look like a person to be given to them:

| Choice | What happens |
|---|---|
| **Auto (recommended)** | It adapts to each person: someone with many photos is matched more strictly; a face that looks almost as much like two people is given to neither (it asks you) |
| **Very strict** | Almost no wrong tags, but more faces to name by hand |
| **Strict** | Fewer wrong tags than Balanced |
| **Balanced** | Between Strict and Less strict |
| **Less strict** | As up to version 1.2.3: more faces found for each person, and more of them wrong |

The choice counts for the photos looked at from now on. To apply it to those already recognised too, press **Check again** next to **Check the people already found**: the faces SavPhotos had given by itself that no longer match leave the person (some end up in **Who is this?**). Faces you chose by hand stay.

## Look at every photo again

**Check all photos again for people** looks at every photo again and finds the faces missed before (two heads close together, for example). With thousands of photos it can take hours; you can close SavPhotos, it goes on the next time. Names and faces you chose by hand stay; some people without a name may change.

You can also pause the search (in **Paused**, or from the People page) and leave the photos of an album out (see [Albums](help:savphotos/albums)).

## Turn it off or start again

- When you turn off **Face recognition**, every face found and every person, with their names, are **deleted at once**. Your photos and your SavContacts contacts stay.
- **Start recognition from zero** › **Reset** deletes what you choose (people, animals, kinds of photo), with the corrections you made by hand, and starts again from zero. It cannot be undone: you have to tick *I understand that what is deleted cannot be recovered*.

All the other settings are in [SavPhotos settings](help:savphotos/settings).
