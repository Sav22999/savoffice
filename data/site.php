<?php
return [
    'url' => 'https://www.savoffice.eu',
    'personal' => 'https://www.saveriomorelli.com/',
    'contact' => 'https://www.saveriomorelli.com/contact-me/',
    'repo' => 'https://github.com/Sav22999/savoffice',
    // where the source of the apps lives: the folder name of each app is added at the end
    'source' => 'https://github.com/Sav22999/savoffice/tree/main/',
    // SavOffice for the computer (desktop/): the files of the latest release on GitHub (made by GitHub Actions, see
    // desktop/README.md): SavOffice-arm64.dmg, SavOffice-x64.dmg, SavOffice-Setup-x64.exe, SavOffice-x64.deb, SavOffice-x64.rpm.
    // The home page offers the one of the visitor's system (Mac, Windows, Linux), nothing on phones and tablets
    'savoffice_desktop' => 'https://github.com/Sav22999/savoffice/releases/latest/download/',
    // SavOffice for Android, the app with all the others in it: its id on Google Play (com.saverio.savoffice), '' until
    // Google has approved it. The apps on their own have theirs in data/projects.php ('play')
    'savoffice_play' => 'com.saverio.savoffice',
];
