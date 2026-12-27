# name: (repo, regex of the files, regex of the note name, options)   layers f (default) and p
import re
VS,VC='sgossner/VSCO-2-CE','sgossner/VCSL'
S='sfzinstruments/'
R={}
def a(n,layer,repo,rx,**o): R[n,layer]=dict(repo=repo,rx=rx,**o)
a('piano','f',S+'SalamanderGrandPiano',r'Samples/([A-G]#?)(\d)v11\.flac',kind='struck',lo=21,hi=108,st=1,max=7)
a('piano','p',S+'SalamanderGrandPiano',r'Samples/([A-G]#?)(\d)v5\.flac',kind='struck',lo=21,hi=108,st=1,max=7)
a('epiano','f',S+'jlearman.jRhodes3d',r'-mono/[A-Z]+_\d+__([A-G]#?)(\d)_3\.flac',kind='struck',lo=28,hi=100,max=5)
a('organ','f',VC,r'Pipe Organ/Loud/.*_([A-G]#?)(\d)\.wav',kind='sus',lo=34,hi=98,st=1,off=12)
a('harpsichord','f',VC,r'Harpsichord, French/Sus.*_([A-G]#?)(\d)_rr1_Main\.wav',kind='struck',lo=26,hi=92,max=4)
a('accordion','f','freepats/button-accordion-HN',r'^Button Accordion HN ([A-G]#?)(\d)\.flac',kind='sus',lo=40,hi=100)
a('violin','f',VS,r'Solo Violin/Arco Vib/.*_([A-G]#?)(\d)_f\.wav',kind='sus',lo=54,hi=101)
a('cello','f',S+'karoryfer-bigcat.cello',r'Samples/sus/([A-G]b?)(\d)_mf_d\.wav',kind='sus',lo=35,hi=85)
a('contrabass','f',VS,r'Solo Contrabass/SusVib/.*_([A-G]#?)(\d)_v3_rr1\.wav',kind='sus',lo=22,hi=62)
a('harp','f',VC,r'Concert Harp/.*_([A-G]#?)(\d)_(?:mf|mp|p)\d\.wav',kind='struck',lo=24,hi=104,max=4.5)
a('guitar','f','freepats/spanish-classical-guitar',r'samples/([A-G]#?)(\d)\.flac',kind='struck',lo=36,hi=88,max=4,step=2)
a('ukulele','f','freepats/ukulele1',r'samples/([A-G]#?)(\d)\.flac',kind='struck',lo=58,hi=88,max=3)
a('eguitar','f','freepats/electric-guitar-FSBS-clean',r'samples/bridge/(?!C2)([A-G]#?)(\d)_s\d_01\.flac',kind='struck',lo=36,hi=90,max=4.5)
a('bassguitar','f','freepats/electric-bass-YR',r'samples/finger/([A-G]#?)()\.flac',kind='struck',lo=27,hi=45,max=4)
a('piccolo','f',VS,r'Woodwinds/Piccolo/Sus/.*_([A-G]#?)(\d)_sustain1\.wav',kind='sus',lo=72,hi=109)
a('flute','f',VS,r'Woodwinds/Flute/susvib/.*_([A-G]#?)(\d)_v1_1\.wav',kind='sus',lo=58,hi=98)
a('recorder','f',VC,r'Baroque Soprano Recorder/Sustain/.*_([A-G]#?)(\d)_rr1_Main\.wav',kind='sus',lo=71,hi=100)
a('oboe','f',VS,r'Woodwinds/Oboe/Vib/.*_([A-G]#?)(\d)_v3_Main\.wav',kind='sus',lo=57,hi=92)
a('clarinet','f',VS,r'Woodwinds/Clarinet/susLong/.*_([A-G]#?)(\d)_v2_rr1_sum\.wav',kind='sus',lo=48,hi=92)
a('bassoon','f',VS,r'Woodwinds/Bassoon/vib/.*_([A-G]#?)(\d)_v2_1\.wav',kind='sus',lo=33,hi=74)
a('bassoon_','f',VS,r'Woodwinds/Bassoon/sus/.*_([A-G]#?)(\d)_v2_1\.wav',kind='sus',lo=33,hi=78)
for n,k,lo,hi in (('sopsax','sop',54,90),('altosax','alt',47,83),('tenorsax','ten',42,78),('barisax','bar',34,72)):
  a(n,'f',S+'MTG.SoloSax',r'Samples/'+k+r'_f_()()\d+\.flac',kind='sus',lo=lo,hi=hi)
a('trumpet','f',VS,r'Brass/Trumpet/sus/.*_([A-G]#?)(\d)_v3_rr1\.wav',kind='sus',lo=50,hi=87)
a('trumpet','p',VS,r'Brass/Trumpet/sus/.*_([A-G]#?)(\d)_v1_rr1\.wav',kind='sus',lo=50,hi=87)
a('horn','f',VS,r'Brass/F Horn/sus/.*_([A-G]#?)(\d)_(?:v2_1|(?<=[DF]4_)v1_1)\.wav',kind='sus',lo=30,hi=80)
a('trombone','f',VS,r'Brass/Tenor Trombone/sus/.*_([A-G]#?)(\d)_v2_1\.wav',kind='sus',lo=32,hi=78)
a('tuba','f',VS,r'Brass/Tuba/sus/.*_([A-G]#?)(\d)_v2_rr1_Mid\.wav',kind='sus',lo=24,hi=65)
a('timpani','f','freepats/timpani',r'samples/\d([A-G]#?)()_v5_rr1\.flac',kind='struck',lo=33,hi=64,max=3.5)
a('xylophone','f',VC,r'Xylophone/Medium Mallets/.*_([A-G]#?)(\d)_ff_01_far\.wav',kind='struck',lo=60,hi=110,max=1.5)
a('glockenspiel','f',VC,r'Idiophones/Glockenspiel/glock_medium_([A-G]#?)(\d)_01\.wav',kind='struck',lo=74,hi=112,max=4)
a('marimba','f',VC,r'Idiophones/Marimba/.*_([A-G]#?)(\d)_med_01\.wav',kind='struck',lo=36,hi=99,max=2.5)
a('vibraphone','f',VC,r'Vibraphone/Soft Mallets/.*_([A-G]#?)(\d)_v2_rr1_Main\.wav',kind='struck',lo=50,hi=92,max=5)
D=S+'virtuosity_drums'
DR={36:('kick','kick_snoff','kickmic mid oh'),38:('snare','snare_center','mid oh'),37:('snare','snare_crossstick','mid oh'),42:('hh','hh_closed','mid oh'),44:('hh','hh_pedal','mid oh'),46:('hh','hh_open','mid oh'),49:('crash','crash_crash','mid oh'),52:('crash','crash_sizzle','mid oh'),51:('ride','ride_ride','mid oh'),43:('ltom','ltom_center','mid oh'),48:('htom','htom_center','mid oh')}

a('epiano_','f',S+'jlearman.jRhodes3c',r'As_\d+__([A-G]#?)([4-7])_4\d\d-mono\.flac',kind='struck',lo=69,hi=100,max=5)
