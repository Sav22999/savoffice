/**
 * Words of today that the dictionaries do not have yet, and the names of this suite. any: right in every language.
 */
const list = (s) => new Set(s.split(/\s+/).filter(Boolean));
export const EXTRA = {
  any: list(`app email e-mail online offline web wifi wi-fi link blog browser smartphone tablet laptop podcast streaming hashtag emoji screenshot widget layout template
    feedback software hardware startup marketing workshop webinar newsletter kanban markdown login logout password passkey backup plugin router chatbot
    android iphone ipad mac macos windows linux ubuntu google gmail youtube whatsapp instagram facebook tiktok linkedin microsoft outlook onedrive apple icloud chrome firefox safari
    word excel powerpoint openstreetmap wikipedia github spotify netflix amazon paypal zoom
    savoffice savdocuments savspreadsheets savpresentations savdrive savmail savnewsletters savcalendar savcontacts savtasks savnotebooks savnotes savdiagrams savwhiteboard savforms
    savpdfs savphotos savpodcasts savreads savbooks savscores savconverter savcompresser savauthenticator savdiary savsplits savschedules savtrackers savclasses savchats savinvites savaccount savcomponents`),
  it: list(`app slide home tag feed tracker vault warning pin kit timer check post chat clip editor file folder desktop trackpad touch spam social webmail cloud download upload refresh reset
    evidenziazione evidenziazioni sottoattività possiede possiedono possiedi possiedo cliccabile cliccabili scrollare googlare whatsappare screenshottare taggare postare bannare skippare loggare
    selfie influencer follower youtuber blogger streamer gamer hacker nerd meme trend brand target budget meeting call briefing brainstorming deadline smartworking coworking freelance
    e-commerce brunch sushi poke smoothie veg vegan spritz ebook audiolibro audiolibri videochiamata videochiamate videolezione videolezioni videoconferenza autocorrezione
    geolocalizzazione criptovaluta criptovalute blockchain retrocompatibile retrocompatibilità multipiattaforma sottocartella sottocartelle sottotitolare rinominabile`),
  en: list('dropdown dropdowns strikethrough barline barlines tuplet tuplets freelancer freelancers coworking crypto selfie selfies vlog vlogs influencer influencers doomscrolling unfollow unfriend whiteboarding'),
  fr: list('courriel numérisation smartphone selfie covoiturage podcast'), de: list('Smartphone Selfie Homeoffice Podcast Blog App Apps Handy googeln'), es: list('selfie blog tuit wifi'),
  pt: list('selfie blog'), nl: list('selfie blog appen'), pl: list('selfie blog smartfon'), ro: list('selfie blog'),
};
