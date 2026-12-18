// "Sahi Kaun? Galat Kaun?" — multiple-choice roasts of netas, filmstars and world news.
//
// type 'true'  → "Which one ACTUALLY happened?"  options[0] is the one real fact, the rest are jokes.
// type 'false' → "Which one is BAKWAAS?"         options[0] is the made-up one, the rest are real.
//
// Rule of the house: every claim we present as real is checked and linked in `src`.
// The made-up options are deliberately absurd so nobody mistakes them for news.
// The game shuffles the options; keep the special one first here.

export const ROASTS = [
  {
    id: 'bondi', cat: "Desk Job", twist: "Not about your 9-to-5. About the most famous desk in America.", who: 'Pam Bondi & the Epstein files', type: 'true',
    prompt: "February 2025. America's Attorney General, Pam Bondi, goes on Fox News and is asked about Jeffrey Epstein's \"client list\" — a document the internet has hunted harder than your cousin hunts for a Netflix password. What did she say, and what happened next?", funny: 3,
    options: [
      'She said it was "sitting on my desk" — and in July her own Justice Department said there was no client list',
      'She released it as a 3-hour podcast with a Spotify exclusive deal',
      'The list was found in a Mar-a-Lago golf cart and declared a "hole in one"',
      'The FBI said the office dog ate it, and the dog was given a medal',
    ],
    fact: 'On Fox News in February 2025 Bondi said the client list was "sitting on my desk right now to review." On 7 July 2025 a DOJ–FBI memo said the review "revealed no incriminating client list". Bondi later said she meant the Epstein files in general.',
    host: 'The world\'s most famous desk. It had a list in February and an empty drawer in July. Even our sarkari files are more loyal than that.',
    src: [['PBS NewsHour', 'https://www.pbs.org/newshour/politics/epstein-client-list-doesnt-exist-doj-says']],
  },
  {
    id: 'epsteinlaw', cat: "U-Turn Ahead", twist: "Traffic advisory. Not about Bengaluru roads.", who: 'Donald Trump', type: 'false',
    prompt: "Donald Trump, a man who has never once changed his mind (source: Donald Trump), spent 2025 wrestling with the Epstein files. Three of these really happened. One was written by our interns after two Red Bulls. Spot the bakwaas.",
    options: [
      'He read every file live on Truth Social in a nine-hour stream, sponsored by a Bible',
      'He called the whole Epstein saga a "hoax"',
      'He then signed a law ordering the Justice Department to release the files',
      'The House passed that law 427 votes to 1',
    ],
    fact: 'After months of calling it a "hoax", Trump switched sides once it was clear the bill would pass. The House voted 427–1, the Senate agreed unanimously, and Trump signed the Epstein Files Transparency Act on 19 November 2025.',
    host: 'Hoax in the morning, law by the evening. That is not a U-turn, that is a full Bengaluru flyover loop.',
    src: [['Axios', 'https://www.axios.com/2025/11/20/trump-epstein-files-bill-signed']],
  },
  {
    id: 'gulf', cat: "Gulf War", twist: "Relax, no tanks. Just one man, one map and one Sharpie.", who: 'Donald Trump', type: 'false',
    prompt: "In early 2025 Trump discovered that when you're President, geography is basically a Google Doc with edit access. Three of these renames and their fallout are real. One is ours. Which one is bakwaas?",
    options: [
      'He renamed the Pacific Ocean "Lake Trump" and asked Google Maps to update it',
      'He renamed the Gulf of Mexico the "Gulf of America"',
      'The White House barred AP reporters from the Oval Office for still saying "Gulf of Mexico"',
      'He changed Denali, the tallest US mountain, back to "Mount McKinley"',
    ],
    fact: 'A 20 January 2025 order renamed the Gulf of Mexico and restored the name Mount McKinley. The Associated Press kept "Gulf of Mexico" because the gulf is shared with other countries, so the White House barred its reporters from the Oval Office and Air Force One.',
    host: 'In India we rename railway stations. In America they rename oceans. Big country, big hobbies.',
    src: [['Axios', 'https://www.axios.com/2025/02/14/ap-trump-white-house-gulf-of-america']],
  },
  {
    id: 'fries', cat: "Internship", twist: "The shortest work experience in history, and it still made the news.", who: 'Donald Trump', type: 'true',
    prompt: "October 2024. A 78-year-old billionaire running for President decides the most relatable thing he can do is get a job. At McDonald's. For roughly the length of a Bollywood interval. What did his \"shift\" involve?", funny: 1,
    options: [
      'Made fries for about half an hour and took press questions through the drive-thru window',
      'Fired Ronald McDonald on live TV with "You\'re fired!"',
      'Renamed the Big Mac the "Big Beautiful Mac"',
      'Ordered 46 Filet-O-Fish to the White House and refused to pay GST',
    ],
    fact: 'On 20 October 2024 Trump put on an apron at a Feasterville-Trevose McDonald\'s, worked the fryer, and held a press conference from the drive-thru window. The restaurant was closed to the public for the visit.',
    host: 'Thirty minutes of work experience. In Indian terms, that is an internship with a LinkedIn post.',
    src: [['ABC News / AP', 'https://abcnews.go.com/US/wireStory/trump-visit-mcdonalds-offers-evidence-harris-work-college-114965009']],
  },
  {
    id: 'bible', cat: "Holy Shopping", twist: "The Good Book. Now with a price tag.", who: 'Donald Trump', type: 'true',
    prompt: "Moses got the Ten Commandments for free, delivery included. In 2024 Trump promoted a Bible bundled with the US Constitution and the lyrics of a country song. How much did salvation cost?", funny: 3,
    options: [
      '$59.99, plus shipping',
      '$4.99, with a free MAGA cap',
      'Free, if you donate a golf course',
      '$1 million, signed by God',
    ],
    fact: 'The Bible, promoted by Trump in March 2024, is a King James Version bundled with the US Constitution, the Declaration of Independence and handwritten lyrics from Lee Greenwood\'s song "God Bless the USA". The price was $59.99 before shipping.',
    host: 'Moses came down the mountain with two tablets. This one came with a shipping fee.',
    src: [['NPR', 'https://npr.org/2024/03/27/1241186975/donald-trump-bible-god-bless-usa']],
  },
  {
    id: 'dogs', cat: "Pet Project", twist: "Not a startup idea. A presidential debate answer.", who: 'Donald Trump', type: 'true',
    prompt: "September 2024. Live presidential debate, 67 million people watching, the future of the free world on the line. Trump uses his time to warn America that migrants in Springfield, Ohio are eating… what?", funny: 1,
    options: [
      '"The dogs… they\'re eating the cats… the pets of the people that live there"',
      'Garfield\'s lasagne, specifically',
      'The entire corn supply of Ohio',
      'The debate moderators\' notes',
    ],
    fact: 'The claim came from an online rumour. Springfield\'s mayor and police said there were no credible reports of it, and PolitiFact rated it "Pants on Fire". The line became one of the biggest memes of the campaign.',
    host: 'The fact-checkers called it Pants on Fire. Which, incidentally, is the only thing nobody in Springfield was eating.',
    src: [['PolitiFact', 'https://politifact.com/factchecks/2024/sep/11/donald-trump/trump-repeats-baseless-claims-that-haitian-immigra/']],
  },
  {
    id: 'rahulseats', cat: "Nervous Nineties", twist: "A cricket term. Also a political career.", who: 'Rahul Gandhi & Congress', type: 'false',
    prompt: "Every family has that one cousin who says \"Is baar pakka top karunga.\" Indian politics has the Congress Lok Sabha scorecard under Rahul Gandhi. Three of these numbers are real. One is our bakwaas. Find it.",
    options: [
      '2024: Congress crossed 100 after a recount found one more seat inside Rahul\'s Bharat Jodo shoes',
      '2014: Congress won just 44 seats',
      '2019: 52 seats, still too few to get the Leader of Opposition post',
      '2024: 99 seats, and Rahul Gandhi finally became Leader of Opposition',
    ],
    fact: 'A party needs about 55 seats (10% of the House) to claim Leader of Opposition. Congress fell short in 2014 (44) and 2019 (52), so the post sat empty for ten years. In 2024 it won 99, and Rahul Gandhi took the job.',
    host: 'Ninety-nine. The only man in India who celebrates getting out on 99 like it\'s a century. Then again, after 44 — it kind of is.',
    src: [['Scroll', 'https://scroll.in/latest/1069792/rahul-gandhi-to-be-leader-of-opposition-in-lok-sabha-says-congress'], ['OneIndia (2014 & 2019 counts)', 'https://www.oneindia.com/india/the-reasons-behind-congress-missing-leader-of-opposition-post-in-2014-and-2019-3862459.html']],
  },
  {
    id: 'hug', cat: "Jaadu Ki Jhappi", twist: "Munna Bhai prescribed it. One MP actually tried it \u2014 on the floor of Parliament.", who: 'Rahul Gandhi', type: 'true',
    prompt: "July 2018. No-confidence motion in the Lok Sabha, the most serious debate of the year. Rahul Gandhi finishes a fiery speech tearing into the Prime Minister. Then, instead of sitting down like a normal person, he…", funny: 1,
    options: [
      'Walking over, hugging a seated Modi, going back to his seat — and winking',
      'Moving a no-confidence motion against himself',
      'Doing 40 push-ups to prove his "fitness to rule"',
      'Gifting Modi a mirror and a copy of "The Monk Who Sold His Ferrari"',
    ],
    fact: 'On 20 July 2018 Rahul crossed the House to hug Modi, who stayed seated and looked surprised. Cameras then caught him winking at a colleague. The government won the vote 325–126, and Modi teased the "eye movements" in his reply.',
    host: 'The government won the vote 325 to 126. Rahul won the meme by a bigger margin.',
    src: [['Scroll', 'https://scroll.in/latest/887392/modi-gains-trust-rahul-confidence-gandhis-embrace-and-wink-make-headlines-across-the-nation']],
  },
  {
    id: 'biological', cat: "Birth Certificate", twist: "Paperwork, for one very special Indian.", who: 'Narendra Modi', type: 'true',
    prompt: "Most Indians can't get their name spelt the same way on two government documents. In May 2024, Prime Minister Modi revealed something about his origins that no Aadhaar form has a checkbox for. He said he'd become convinced that…", funny: 1,
    options: [
      'He was not born biologically — God had sent him, and his energy is not biological',
      'He is actually three chaiwalas standing on each other\'s shoulders in a kurta',
      'His beard has its own Cabinet portfolio',
      'He has not blinked since 2014',
    ],
    fact: 'In a News18 interview during the 2024 campaign, Modi said that after his mother\'s death he became convinced he had not been born biologically but sent by God. Opposition leaders and the internet had a field day. Later, on a podcast, he said: "I am human, not God."',
    host: 'The opposition demanded a birth certificate. God declined to comment.',
    src: [['The News Minute', 'https://www.thenewsminute.com/news/pm-modi-invites-ridicule-for-saying-he-is-not-biological-but-sent-by-god']],
  },
  {
    id: 'modiscience', cat: "Out of Syllabus", twist: "WhatsApp University's physics department, now with a seat in government.", who: 'Narendra Modi', type: 'false',
    prompt: "India produces world-class scientists, and also world-class science statements. Three of these were said by Narendra Modi himself. One was said by somebody else entirely. Which one was NOT Modi?",
    options: [
      'The internet and satellites existed in the time of the Mahabharata',
      'A tea-seller made tea using gas from a drain (World Biofuel Day, 2018)',
      'Clouds could help Indian jets dodge Pakistani radar (Balakot, 2019)',
      'He has come to believe he was not born biologically (2024)',
    ],
    fact: 'Trick question: the Mahabharata-internet theory came from Tripura chief minister Biplab Deb in 2018, not Modi. Modi did tell the drain-gas tea story in 2018, the cloud-cover radar remark was in a May 2019 interview (BJP handles shared and then deleted the clip), and the "not biological" line was in 2024.',
    host: 'A strong team effort. Modi supplied the clouds and the drain gas; Biplab Deb brought the WiFi.',
    src: [['PM India (biofuel speech)', 'https://www.pmindia.gov.in/en/news_updates/pms-address-at-the-inauguration-of-world-biofuel-day-2018/'], ['Dawn (cloud radar)', 'https://www.dawn.com/news/1481841'], ['Scroll (Biplab Deb)', 'https://scroll.in/latest/876406/now-tripura-cm-claims-indias-space-programme-proves-internet-existed-in-mahabharata-era']],
  },
  {
    id: 'kejriwal', cat: "Winter Is Coming", twist: "Not Game of Thrones. A muffler.", who: 'Arvind Kejriwal', type: 'true',
    prompt: "Arvind Kejriwal: anti-corruption crusader, three-time Delhi CM, the only Indian politician whose winter wear has its own fan club. February 2025, Delhi votes. What happened to the man himself?", funny: 1,
    options: [
      'He lost his own New Delhi seat to the BJP\'s Parvesh Verma, by about 4,000 votes',
      'He won by gifting every voter a free muffler',
      'He was sworn in as Punjab CM by mistake',
      'He won unopposed after Congress forgot to file its nomination',
    ],
    fact: 'Kejriwal had won New Delhi in 2013, 2015 and 2020. In 2025 Parvesh Verma beat him 30,088 votes to 25,999, and AAP lost Delhi to the BJP.',
    host: 'Ten winters in that muffler. Then the cold wave finally reached the ballot box.',
    src: [['Lokmat Times', 'https://www.lokmattimes.com/national/delhi-election-results-2025-arvind-kejriwal-loses-new-delhi-seat-to-bjps-parvesh-verma-a505']],
  },
  {
    id: 'kangana', cat: "Queen", twist: "The film. The MP. The airport.", who: 'Kangana Ranaut', type: 'false',
    prompt: "Kangana Ranaut owns four National Awards, one Lok Sabha seat and zero unspoken opinions. Three of these Kangana facts are real. One was invented by our writers, who now fear for their lives. Which one is bakwaas?",
    options: [
      'She announced a sequel called "Emergency 2: The Slap Strikes Back"',
      'She won the Mandi Lok Sabha seat for the BJP in 2024',
      'Days after the result, a CISF constable at Chandigarh airport allegedly slapped her',
      'In 2021 she said India got "real" freedom in 2014',
    ],
    fact: 'Kangana won Mandi in June 2024. On 6 June a CISF constable allegedly slapped her during a security check at Chandigarh airport, reportedly angry about Kangana\'s old remarks on the farmers\' protest; the constable was suspended. In 2021 she had called 1947 freedom "bheekh" (alms) and said the real thing arrived in 2014.',
    host: 'Bollywood gave her four National Awards. Parliament gave her one airport security check she will never forget.',
    src: [['Scroll (airport)', 'https://scroll.in/latest/1068943/actor-and-bjp-mp-kangana-ranaut-allegedly-slapped-by-cisf-constable-at-chandigarh-airport'], ['Deccan Herald (2014 remark)', 'https://www.deccanherald.com/india/kangana-ranaut-says-1947-was-bheek-and-india-got-real-freedom-in-2014-triggers-outrage-1049609.html']],
  },
  {
    id: 'vimal', cat: "Clean Chit", twist: "Two stars, one elaichi ad, and only one apology.", who: 'Ajay Devgn, SRK & Akshay', type: 'false',
    prompt: "Three of Bollywood's biggest heroes once shared a frame — not for a film, but for an \"elaichi\" ad that everybody in India knows is not about elaichi. Three of these facts about the saga are real. Which one is bakwaas?",
    options: [
      'Ajay Devgn apologised publicly and switched to endorsing mouthwash',
      'Ajay Devgn, Shah Rukh Khan and Akshay Kumar all appeared in Vimal Elaichi ads',
      'Akshay apologised after fans dug up an old clip of him saying he\'d "never do a gutka ad"',
      'Akshay said he would donate his fee to a "worthy cause"',
    ],
    fact: 'In April 2022 Akshay quit as Vimal Elaichi\'s brand ambassador and apologised, after fans reposted his older vow never to endorse gutka. Ajay Devgn did not apologise; he defended actors who appear in such ads. Health activists said Akshay\'s apology came too late.',
    host: 'Devgn never said sorry. Zubaan kesari, conscience bhi kesari.',
    src: [['The News Minute', 'https://www.thenewsminute.com/flix/after-backlash-akshay-kumar-apologises-endorsing-pan-masala-brand-163105']],
  },
  {
    id: 'canada', cat: "Visa On Arrival", twist: "Bollywood's most patriotic passport story.", who: 'Akshay Kumar', type: 'true',
    prompt: "For years, the man who has made more patriotic films than the Films Division held a passport with a maple leaf on it, and the internet called him \"Canada Kumar\". How did the saga finally end?", funny: 1,
    options: [
      'On Independence Day 2023 he posted his Indian citizenship certificate: "Dil aur citizenship, dono Hindustani"',
      'Canada sent him back after a 30-day free trial',
      'He was deported for making four films in one Canadian winter',
      'He still has the Canadian passport; the Indian one was a movie prop',
    ],
    fact: 'Because India does not allow dual citizenship, Akshay had been a Canadian citizen for years, and trolls called him "Canada Kumar". He got Indian citizenship back and posted the certificate on 15 August 2023. He called the date a coincidence.',
    host: 'The most patriotic man in Bollywood needed a visa to watch his own films in Toronto. And then — a happy ending, on cue, on Independence Day.',
    src: [['Scroll', 'https://scroll.in/latest/1054359/akshay-kumar-renounces-canadian-citizenship-becomes-indian-national']],
  },
  {
    id: 'ambani', cat: "Budget Wedding", twist: "Ironically.", who: 'The Ambani wedding', type: 'false',
    prompt: "In 2024 India's richest family threw a wedding so long it needed a season finale. Three of these wedding facts are real. One we made up, out of pure jealousy. Which one?",
    options: [
      'Guests had to clear a JEE-level entrance exam to get a dinner plate',
      'Rihanna performed at the pre-wedding party in Jamnagar',
      'Justin Bieber sang at the sangeet in Mumbai',
      'Bieber was reportedly paid around $10 million for it',
    ],
    fact: 'Rihanna headlined the Jamnagar pre-wedding in March 2024, and Justin Bieber performed at the sangeet on 5 July. Reports put his fee at about $10 million (Rs 83 crore). These fee numbers were never officially confirmed.',
    host: 'Bieber got $10 million for one night. Your cousin\'s wedding DJ got a samosa and was asked to play "Kala Chashma" eleven times.',
    src: [['Fortune', 'https://fortune.com/2024/07/08/indias-richest-family-justin-bieber-wedding/']],
  },
  {
    id: 'dolly', cat: "Windows Update", twist: "Microsoft's co-founder, installing chai.", who: 'Bill Gates', type: 'true',
    prompt: "February 2024. The man who co-founded Microsoft, one of the richest people on the planet, posts a viral video from India. Who's his co-star?", funny: 1,
    options: [
      'Nagpur\'s Dolly Chaiwala, who later said he had no idea who Gates was',
      'Gates buying a "genuine" Windows CD at Nehru Place',
      'Gates learning to drive through a Silk Board junction jam',
      'Gates waiting in line at an Aadhaar update centre',
    ],
    fact: 'Gates posted the clip, which opens with him ordering "One chai, please", and it got tens of millions of views. Dolly Chaiwala (Sunil Patil) later said he did not recognise the billionaire at the time.',
    host: 'The richest man in the room didn\'t know he was the richest man in the room. Peak Indian chai-stall energy.',
    src: [['Gulf News', 'https://gulfnews.com/world/asia/india/didnt-recognise-who-he-was-viral-tea-vendor-dolly-chaiwala-on-serving-tea-to-bill-gates-1.1709267316072']],
  },
  {
    id: 'kisscam', cat: "Fix You", twist: "Coldplay song. Also what HR had to do afterwards.", who: 'Coldplay', type: 'true',
    prompt: "July 2025, a Coldplay concert near Boston. Sixty thousand people, phones up. The jumbotron kiss cam swings into the crowd and lands on a couple who very much did not want to be on a jumbotron. Who were they?", funny: 3,
    options: [
      'A tech CEO cuddling his own company\'s HR chief — he resigned three days later',
      'Chris Martin\'s accountant, mid-Zoom call',
      'Elon Musk and a Cybertruck',
      'Two Bengaluru techies still on their 9 pm stand-up',
    ],
    fact: 'At Gillette Stadium on 16 July 2025 the kiss cam found Astronomer CEO Andy Byron with chief people officer Kristin Cabot. They ducked, Chris Martin joked about it on stage, the clip went global, and Byron resigned on 19 July.',
    host: 'HR is the department you complain TO. Not the one you get caught WITH.',
    src: [['ABC7', 'https://abc7.com/post/coldplay-concert-couple-video-astronomer-ceo-andy-byron-resigns-viral-kiss-cam-moment/17199880/']],
  },
  {
    id: 'musk', cat: "Bathroom Fittings", twist: "Not a Jaquar ad. A 44-billion-dollar man.", who: 'Elon Musk', type: 'false',
    prompt: "The world's richest man has a sense of humour he is extremely proud of, mostly by himself. Three of these Elon moments really happened. One is our bakwaas. Which one?",
    options: [
      'He finally fought Zuckerberg in a cage match in Rome and won by TKO',
      'He walked into Twitter HQ carrying a sink: "let that sink in"',
      'He paid $44 billion for Twitter and renamed it X',
      'When the cage fight fizzled, he called Zuckerberg "a chicken"',
    ],
    fact: 'Musk carried a sink into Twitter\'s San Francisco office on 26 October 2022, just before his $44 billion purchase closed; the site was renamed X in 2023. The Musk–Zuckerberg cage fight was hyped for weeks in 2023 but never happened. Zuckerberg said "it\'s time to move on", and Musk called him a chicken.',
    host: 'Forty-four billion dollars, and the only fight that actually happened was with the English language: "let that sink in".',
    src: [['Rolling Stone (sink)', 'https://www.rollingstone.com/culture/culture-news/elon-musks-brought-sink-twitter-headquarters-1234619068/'], ['NBC Bay Area (cage fight)', 'https://www.nbcbayarea.com/news/national-international/zuckerberg-dismisses-musk-for-avoiding-cage-fight-its-time-to-move-on/']],
  },
  {
    id: 'slap', cat: "Hit Movie", twist: "One slap, watched by a hundred million people.", who: 'Will Smith', type: 'true',
    prompt: "Oscars 2022. Will Smith walks on stage, slaps Chris Rock, walks back to his seat — and wins Best Actor the same night. The Academy took two weeks to decide his punishment. What did he get?", funny: 2,
    options: [
      'Banned from all Academy events for 10 years — but he kept his Oscar',
      'He had to host the next Oscars for free',
      'He was made to watch "After Earth" on loop',
      'He had to hand his Oscar to Chris Rock',
    ],
    fact: 'He won Best Actor the same night. Smith had already resigned from the Academy. On 8 April 2022 it banned him from its events for 10 years, but it did not take back his award.',
    host: 'Slapped a man on live TV and still went home with the trophy. In India we call that "winning the argument at a wedding".',
    src: [['NPR', 'https://www.npr.org/2022/04/08/1091681181/the-academy-bans-will-smith-for-10-years-for-chris-rock-slap']],
  },
];

export const ROAST_ASK = {
  true: 'KAUN SA SACH HAI? · Which one actually happened?',
  false: 'KAUN SA BAKWAAS HAI? · Which one is made up?',
};

// Finale: "Pehchaan Kaun?" — clues get easier one by one; answer early for more points.
// Every clue is a checked fact (sources below). Options: right answer first.
export const PEHCHAAN = [
  {
    id: 'p-musk', options: ['Elon Musk', 'Mark Zuckerberg', 'Jeff Bezos', 'Mukesh Ambani'],
    clues: [
      'I once walked into an office carrying plumbing, purely for a pun.',
      'I challenged a rival to a cage fight, then needed an MRI instead.',
      'When he said "time to move on", I called him a chicken.',
      'I paid $44 billion for a bird and then renamed it a letter.',
    ],
    host: 'Forty-four billion dollars and the bird still flew away.',
    src: [['Rolling Stone', 'https://www.rollingstone.com/culture/culture-news/elon-musks-brought-sink-twitter-headquarters-1234619068/']],
  },
  {
    id: 'p-akshay', options: ['Akshay Kumar', 'Ajay Devgn', 'Shah Rukh Khan', 'Ranveer Singh'],
    clues: [
      'For years my passport had a maple leaf on it.',
      'An old video of me promising something about gutka came back to haunt me.',
      'I said sorry to my fans and promised the fee would go to a "worthy cause".',
      'On 15 August 2023 I posted: "Dil aur citizenship, dono Hindustani."',
    ],
    host: 'Four films a year, one passport. Finally the right ratio.',
    src: [['Scroll', 'https://scroll.in/latest/1054359/akshay-kumar-renounces-canadian-citizenship-becomes-indian-national']],
  },
  {
    id: 'p-rahul', options: ['Rahul Gandhi', 'Arvind Kejriwal', 'Akhilesh Yadav', 'Shashi Tharoor'],
    clues: [
      'I have been on a very long walk. Thousands of kilometres long.',
      'In Parliament, I once gave a hug nobody asked for, then winked.',
      'My party scored 44, then 52, then 99.',
      'In 2024 I finally became Leader of Opposition.',
    ],
    host: 'Ninety-nine not out. In this house we celebrate that.',
    src: [['Scroll', 'https://scroll.in/latest/1069792/rahul-gandhi-to-be-leader-of-opposition-in-lok-sabha-says-congress']],
  },
  {
    id: 'p-trump', options: ['Donald Trump', 'Elon Musk', 'Boris Johnson', 'Joe Biden'],
    clues: [
      'I once sold a holy book for $59.99, shipping extra.',
      'I worked the fryer at a McDonald\'s for about half an hour.',
      'I renamed a gulf, and banned reporters who didn\'t use the new name.',
      'I called the Epstein files a "hoax", then signed the law to release them.',
    ],
    host: 'The only man who can rename an ocean and a fast food shift in the same CV.',
    src: [['Axios', 'https://www.axios.com/2025/02/14/ap-trump-white-house-gulf-of-america']],
  },
];

// The host gives out points for no good reason. That is the whole point.
export const WHIMS = [
  ['+20', 'for saying it with the confidence of a TV debate anchor'],
  ['+15', 'for the funniest wrong answer of the night'],
  ['+10', 'because the host is in a good mood'],
  ['-10', 'for trying to pitch a startup in the middle of a question'],
  ['+5', 'for not forwarding anything during the show'],
  ['-5', 'for saying "actually" one time too many'],
  ['+10', 'for a guess so bad it became good again'],
];
