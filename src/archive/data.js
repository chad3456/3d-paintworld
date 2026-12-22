// Content for "The Archive of Doom", a fan page about Doctor Doom.
// Sources: Wikipedia's "Doctor Doom" article (publication history, characterization, themes,
// reception) and Wikiquote's pages for Doctor Doom, the Fantastic Four films (2005, 2007, 2015),
// Avengers: Doomsday, Fantastic Four (1994 TV series), The Avengers: Earth's Mightiest Heroes
// and Marvel: Ultimate Alliance. Quotes are brief excerpts, credited to the issue or film.

export const DOSSIER = [
  ['Name', 'Victor von Doom'],
  ['Title', 'Monarch of Latveria · Doctor Doom · once God Emperor and Sorcerer Supreme'],
  ['Born', 'Latveria, to a Romani family. His mother Cynthia was a witch; his father Werner was a healer.'],
  ['Created by', 'Stan Lee & Jack Kirby'],
  ['First appearance', 'The Fantastic Four #5 (July 1962)'],
  ['Origin story', 'Fantastic Four Annual #2 (1964)'],
  ['Archenemy', 'Reed Richards, his college rival and "dark mirror"'],
  ['Rules from', 'Castle Doom, in the capital Doomstadt (once Hassenstadt and Castle Sabbat)'],
  ['Code', 'He always keeps his word.'],
];

export const ERAS = [
  { id: 'all', name: 'All' },
  { id: 'silver', name: '1960s' },
  { id: 'bronze', name: '1970s–90s' },
  { id: 'modern', name: '2000s–now' },
  { id: 'screen', name: 'On screen' },
];

export const MOMENTS = [
  { y: '1962', era: 'silver', t: 'Doom approaches', w: 'The Fantastic Four #5', d: 'Lee and Kirby\'s first lasting supervillain arrives: Reed\'s scarred college peer, trained in magic in Tibet, already the ruler of Latveria. His time machine sends the team after Blackbeard\'s treasure, and it goes on to become Marvel\'s standard time-travel device.' },
  { y: '1963', era: 'silver', t: 'The dark mirror', w: 'Fantastic Four #10', d: 'Often called the best early Doom story. It cements him as Reed Richards\' shadow, his "distorted double". The same year he fights Spider-Man in Amazing Spider-Man #5.' },
  { y: '1964', era: 'silver', t: 'The origin', w: 'Fantastic Four Annual #2', d: 'Victor\'s mother is killed when he is a baby. His father dies of cold fleeing the Baron\'s soldiers. At Empire State University he builds a machine to reach his mother in Hell; it explodes, and he blames Reed, who had warned him about the error.' },
  { y: '1969', era: 'silver', t: 'The village no one may leave', w: 'Fantastic Four #84–87', d: 'Kirby\'s last great Doom arc, inspired by The Prisoner. The team is trapped in a Latverian village where every need is met but no one may leave, and Doom kills a servant for endangering his art collection.' },
  { y: '1971', era: 'bronze', t: 'The yearly duel with the Devil', w: 'Astonishing Tales', d: 'Doom\'s solo series reveals that his mother\'s soul is damned to Hell, and that every year he personally fights the Devil for her freedom. He loses again and tells his servant Boris, "Doom needs no one. Doom wants no one."' },
  { y: '1977', era: 'bronze', t: 'Captain America leaves him on the throne', w: 'Super-Villain Team-Up #10–12', d: 'The Red Skull seizes Latveria by promising democracy. Doom\'s fury at seeing Boris in chains surprises Captain America, who decides to leave Doom in power because he "wants the best for his people".' },
  { y: '1980', era: 'bronze', t: 'What if he had listened?', w: 'What If? #22', d: 'Victor heeds Reed\'s warning, avoids the scar, rescues his mother and marries Valeria. When Mephisto demands one sacrifice, he still chooses Valeria rather than himself.' },
  { y: '1981', era: 'bronze', t: 'Marvel\'s greatest villain', w: 'Superman and Spider-Man', d: 'In the second Marvel/DC crossover, editor Jim Shooter picks Doom as Marvel\'s villain: "Their greatest hero against our greatest villain."' },
  { y: '1981', era: 'bronze', t: 'Doom in Camelot', w: 'Iron Man', d: 'Doom and Tony Stark are stranded in Arthurian Camelot. It begins Doom\'s long alliance, and romance, with the sorceress Morgan le Fay.' },
  { y: '1981', era: 'bronze', t: 'The mask that burned', w: 'John Byrne\'s Fantastic Four', d: 'Byrne makes Doom a man of honour and adds a famous twist: the accident left only a small scar. Doom\'s arrogance made it monstrous, because he put on his newly forged mask before it had cooled.' },
  { y: '1987', era: 'bronze', t: 'Emperor Doom', w: 'Marvel Graphic Novel', d: 'Doom uses the Purple Man\'s mind-control power to rule the entire world, and finds that a world at peace under him leaves him strangely unsatisfied.' },
  { y: '1989', era: 'bronze', t: 'Triumph and Torment', w: 'Doctor Strange & Doctor Doom', d: 'After decades of yearly defeats, Doom wins Doctor Strange\'s help, enters Hell, and finally frees his mother\'s soul from Mephisto.' },
  { y: '1989', era: 'bronze', t: '"The future is fluid"', w: 'Iron Man (Doomquest sequel)', d: 'Back in time with Iron Man, Doom confronts and kills a future version of himself, rejecting the idea that his fate is fixed.' },
  { y: '1992', era: 'bronze', t: 'Beaten by Squirrel Girl', w: 'Marvel Super-Heroes #8', d: 'Squirrel Girl and her squirrels drive off Doom\'s ambush of Iron Man. It became a running joke, and later stories confirm it was the real Doom, not a Doombot.' },
  { y: '1993', era: 'bronze', t: 'Doom 2099', w: 'Doom 2099 #1', d: 'A Doom appears in a dystopian late 21st century and tries to impose order on chaos. The series never says whether he is the original.' },
  { y: '2003', era: 'modern', t: 'Unthinkable', w: 'Fantastic Four vol. 3 #66–70, #500', d: 'Mark Waid\'s Doom forsakes science for sorcery. He sacrifices his first love, Valeria, to demons for power and imprisons Franklin Richards in Hell, until Reed escapes with Doctor Strange\'s help and Doom is dragged into Hell himself.' },
  { y: '2003', era: 'modern', t: 'Count Otto von Doom', w: 'Marvel 1602', d: 'Neil Gaiman reimagines him in the Elizabethan age as Count Otto von Doom, ruler of Latveria.' },
  { y: '2005', era: 'modern', t: 'Books of Doom', w: 'Ed Brubaker', d: 'A retelling of the origin that asks whether his path to dictatorship was fate or flaw. Following Kirby, it never shows his face.' },
  { y: '2010', era: 'modern', t: 'Judged by a goddess', w: 'Doomwar', d: 'Doom seizes Wakanda\'s vibranium and battles Black Panther and Shuri. The panther goddess Bast weighs his soul and finds that he truly wishes the best for humanity, through his own authoritarian rule.' },
  { y: '2011', era: 'modern', t: 'Joining the Future Foundation', w: 'FF #1', d: 'Valeria Richards offers to repair Doom\'s damaged mind in exchange for his help, and the Fantastic Four\'s greatest enemy joins their think tank.' },
  { y: '2015', era: 'modern', t: 'God Emperor Doom', w: 'Secret Wars', d: 'With Doctor Strange and the Molecule Man, Doom steals the power of the Beyonders and builds Battleworld from the dead multiverse, ruling as God. In its tie-ins, characters say "Doom" where they would say "God". In the end Reed restores the multiverse and heals Doom\'s face.' },
  { y: '2016', era: 'modern', t: 'Infamous Iron Man', w: 'Brian Michael Bendis', d: 'Unhappy with having been a god, a reformed Doom takes up Tony Stark\'s legacy as the third Iron Man, until a demon burns his face again.' },
  { y: '2019', era: 'modern', t: 'His first solo series', w: 'Doctor Doom', d: 'Doom is framed for a space-station disaster he had warned about, and is killed, then sent back by Death herself as her "greatest servant".' },
  { y: '2024', era: 'modern', t: 'Sorcerer Supreme', w: 'Blood Hunt', d: 'Doom is granted the title of Sorcerer Supreme during a vampire invasion, then breaks his promise and refuses to give it back.' },
  { y: '2025', era: 'modern', t: 'One World Under Doom', w: 'Ryan North & R.B. Silva', d: 'Doom takes over the whole planet. He accidentally kills his goddaughter Valeria Richards, and trades his own life to the Living Tribunal to bring her back.' },
  { y: '2005', era: 'screen', t: 'Julian McMahon', w: 'Fantastic Four (2005, 2007)', d: 'A billionaire Victor, exposed to the same cosmic storm as the team, turns to metal and to villainy over two films.' },
  { y: '2015', era: 'screen', t: 'Toby Kebbell', w: 'Fantastic Four (2015)', d: 'A reboot that reimagines Victor as a brilliant, alienated member of Reed\'s research team.' },
  { y: '2025', era: 'screen', t: 'Robert Downey Jr.', w: 'The Fantastic Four: First Steps (cameo)', d: 'The former Iron Man is revealed as the MCU\'s Doom, with further cameos in 2026.' },
  { y: '2026', era: 'screen', t: 'Avengers: Doomsday', w: 'Russo brothers', d: 'Grieving his wife and son, Doom tears out Loki\'s World Heart, collapses the multiverse, kills Thor, sacrifices Steve Rogers\' son James and rebuilds reality as God Emperor of Battleworld. He returns in Avengers: Secret Wars (2027).' },
];

// k: comics | film | anim (animation & games) | creators
export const QUOTES = [
  { k: 'comics', q: 'Many demons rule Victor von Doom, but not those of pettiness or fear!', who: 'Doctor Doom', src: 'Fantastic Four #116 (1971)' },
  { k: 'comics', q: 'Doom approaches!', who: 'Doctor Doom', src: 'Fantastic Four #116 (1971)' },
  { k: 'comics', q: 'I was a God, Valeria. I found it… beneath me.', who: 'Doctor Doom', src: 'Fantastic Four #611 (Jonathan Hickman)' },
  { k: 'comics', q: 'Doom needs no one. Doom wants no one.', who: 'Doctor Doom, after losing his yearly duel for his mother\'s soul', src: 'Astonishing Tales, "Though Some Call It Magic!" (1971)' },
  { k: 'comics', q: 'None may defy me with impunity!', who: 'Doctor Doom, crushing a rebellion by bringing his own castle down on the rebels', src: 'Astonishing Tales (1970–71)' },
  { k: 'comics', q: 'The future is fluid. It can be changed.', who: 'Doctor Doom, before killing his own future self', src: 'Iron Man (1989)' },
  { k: 'comics', q: '[Doom] wants the best for his people.', who: 'Captain America, choosing to leave Doom on Latveria\'s throne', src: 'Super-Villain Team-Up #10–12 (1977)' },
  { k: 'film', q: 'Hell answers to me, for I am Doom.', who: 'Doctor Doom (Robert Downey Jr.)', src: 'Avengers: Doomsday (2026)' },
  { k: 'film', q: 'The multiverse is an abomination, a plague of infinite possibilities and zero accountability. It murdered my family; it needs to be destroyed.', who: 'Doctor Doom (Robert Downey Jr.)', src: 'Avengers: Doomsday (2026)' },
  { k: 'film', q: 'You only know one Stark. Doom has buried thousands.', who: 'Doctor Doom, to Thor', src: 'Avengers: Doomsday (2026)' },
  { k: 'film', q: 'God, mutant, or man, you will never be ready for what is to come.', who: 'Doctor Doom', src: 'Avengers: Doomsday (2026)' },
  { k: 'film', q: 'Do you think we were given the powers of gods just so we could reject them?', who: 'Victor von Doom (Julian McMahon)', src: 'Fantastic Four (2005)' },
  { k: 'film', q: 'Susan… you\'re fired!', who: 'Victor von Doom (Julian McMahon)', src: 'Fantastic Four (2005)' },
  { k: 'film', q: 'Susan, every man dreams he\'ll meet a woman he can give the world to. In my case, it\'s not just a metaphor.', who: 'Victor von Doom (Julian McMahon), proposing to Sue Storm', src: 'Fantastic Four (2005)' },
  { k: 'film', q: 'What\'s the matter? Afraid of ghosts?', who: 'Victor von Doom (Julian McMahon), returning from the dead', src: 'Fantastic Four: Rise of the Silver Surfer (2007)' },
  { k: 'film', q: 'Now let\'s be clear about this, shall we? I hate you. All of you. But the world\'s at stake, and we need to work together to survive.', who: 'Victor von Doom (Julian McMahon), to the Fantastic Four', src: 'Fantastic Four: Rise of the Silver Surfer (2007)' },
  { k: 'film', q: 'If this world must die so that mine may live, so be it.', who: 'Victor von Doom (Toby Kebbell)', src: 'Fantastic Four (2015)' },
  { k: 'film', q: 'The earth is dying. Humanity had its chance.', who: 'Victor von Doom (Toby Kebbell)', src: 'Fantastic Four (2015)' },
  { k: 'film', q: 'The kind men like you must never possess.', who: 'Victor von Doom (Toby Kebbell), asked what kind of power he gained', src: 'Fantastic Four (2015)' },
  { k: 'film', q: 'I have always been alone.', who: 'Victor von Doom (Toby Kebbell), to Franklin Storm', src: 'Fantastic Four (2015)' },
  { k: 'anim', q: 'You have a great destiny to fulfill, Victor. You must survive… and triumph!', who: 'Werner von Doom, his father\'s last words', src: 'Fantastic Four (1994 animated series), "The Mask of Doom"' },
  { k: 'anim', q: 'Doctor Doom does not fail.', who: 'Doctor Doom, destroying a robot that reported failure', src: 'Fantastic Four (1994 animated series)' },
  { k: 'anim', q: 'Sometimes expediency outweighs originality.', who: 'Doctor Doom, apologising for the "damsel in distress" cliché after kidnapping Sue', src: 'Fantastic Four (1994 animated series)' },
  { k: 'anim', q: 'A toast, Boris: to Reed Richards and the Fantastic Four, who have of late passed on to the undiscovered country. Bereft of their interference, I\'m free to bring much-needed peace and order to a world gone mad.', who: 'Doctor Doom', src: 'Fantastic Four (1994 animated series)' },
  { k: 'anim', q: 'Reed Richards, dead of a virus. How common.', who: 'Doctor Doom, to Bruce Banner', src: 'Fantastic Four (1994 animated series)' },
  { k: 'anim', q: 'You primrose popinjay!', who: 'Doctor Doom, to Daredevil', src: 'Fantastic Four (1994 animated series)' },
  { k: 'anim', q: 'Doom does not surrender.', who: 'Doctor Doom, to Iron Man', src: 'The Avengers: Earth\'s Mightiest Heroes, "The Private War of Doom"' },
  { k: 'anim', q: 'What use is the perfect universe without Victor von Doom to reign over it?', who: 'Doctor Doom, arguing with his own future self', src: 'Marvel: Ultimate Alliance (2006 game)' },
  { k: 'anim', q: 'I have little time for your petty threats, Colonel. Surrender your ship now, or I shall destroy it.', who: 'Doctor Doom, to Nick Fury', src: 'Marvel: Ultimate Alliance (2006 game)' },
  { k: 'anim', q: 'How often have we all had victory firmly in our grasp only to have it snatched away by the heroes?', who: 'Doctor Doom, to the Masters of Evil', src: 'Marvel: Ultimate Alliance (2006 game)' },
  { k: 'anim', q: 'I now control the absolute power of the mightiest god of Asgard. The universe is mine for the taking.', who: 'Doctor Doom, after stealing Odin\'s power', src: 'Marvel: Ultimate Alliance (2006 game)' },
  { k: 'creators', q: '"Doctor Doom": eloquent in its simplicity, magnificent in its implied menace.', who: 'Stan Lee, on choosing the name', src: 'via Wikipedia' },
  { k: 'creators', q: 'Dr. Doom was the classic conception of Death… Death is something without mercy and human flesh contains that element of mercy. Therefore, I had to erase it, and I did it with a mask.', who: 'Jack Kirby', src: '1987 interview' },
  { k: 'creators', q: 'He gets a cut on his chin! … That scar grows so large that it affects his entire brain. It\'s an inferiority complex.', who: 'Jack Kirby', src: '1992 interview' },
  { k: 'creators', q: 'Their greatest hero against our greatest villain.', who: 'Jim Shooter, on picking Doom to face Superman and Spider-Man', src: '1981' },
  { k: 'creators', q: 'Tony\'s reflection in a dark mirror.', who: 'David Michelinie, on Doom and Iron Man', src: 'via Wikipedia' },
  { k: 'creators', q: 'Yes, OK, yes, that is fascism. But when I\'m doing it, it\'s not fascism, it\'s the actual best guy doing it, so it\'s fine.', who: 'Ryan North, describing Doom\'s reasoning', src: 'One World Under Doom interviews (2025)' },
];

export const MASK = [
  { who: 'Jack Kirby (1960s)', t: 'A tiny scar on the cheek. Doom hides his face not from the world but from himself, and his perfectionism turns one small flaw into a hatred of everyone better than him.' },
  { who: 'John Byrne (1980s)', t: 'The face is truly ruined, and by Doom himself: he put on his mask before it had cooled. Only his robots may see him unmasked.' },
  { who: 'Ed Brubaker (2005)', t: '"Following Kirby\'s example, I think it\'s better not to show it." The face stays hidden.' },
  { who: 'Jonathan Hickman (2015)', t: 'The scarring is drawn as severely as possible, to show that "there\'s still something fundamentally flawed within him that manifests itself externally".' },
];

export const POWERS = [
  { n: 'Genius', t: 'One of Marvel\'s greatest scientists and engineers: time machines, Doombots, body-swapping, and cures his rivals could not find.' },
  { n: 'Sorcery', t: 'Trained by Tibetan monks and later by Morgan le Fay. He has absorbed and projected energy, travelled between dimensions, healed and summoned demons. He placed second in the Aged Genghis\'s tournament, and later held the title of Sorcerer Supreme.' },
  { n: 'The Armour', t: 'A nearly indestructible, computer-assisted battlesuit with lasers, force fields, life support and lethal shocks, plus superhuman strength.' },
  { n: 'Mind transfer', t: 'Taught by the alien Ovoids, he can move his consciousness into another body through eye contact.' },
  { n: 'Diplomatic immunity', t: 'As a head of state, he escapes prosecution for most of his crimes outside Latveria.' },
  { n: 'Doombots', t: 'Robot doubles so convincing that no one, sometimes not even the robot, knows whether the real Doom is in the room.' },
];

export const LEGACY = [
  { t: 'Darth Vader\'s ancestor?', d: 'Critics note the scarred man in armour, haunted by his mother\'s death, who becomes a tyrant, and suggest Doom influenced Vader.' },
  { t: 'MF DOOM', d: 'The rapper took his name and masked persona from Doctor Doom.' },
  { t: 'A modern Faust', d: 'He is often read as a Faust figure who trades everything, even love, for power and knowledge, and as a descendant of Shakespeare\'s Richard III and Iago.' },
  { t: 'Romani history', d: 'His 1964 origin places him in a persecuted Romani community. Germany\'s Roma Center e.V. praised Lee and Kirby\'s grasp of that history, and other writers have criticised how Marvel clusters Romani characters around sorcery.' },
];
