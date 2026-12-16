'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Highlighter,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { supabase, VocabWord } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

type ReadingQuestion = {
  id: string;
  prompt: string;
  answer: string;
  options?: string[];
};

type ReadingItem = {
  day: number;
  sourceBook: 'Volume 1' | 'Volume 3';
  textLabel: string;
  title: string;
  subtitle?: string;
  paragraphs: string[];
  questions: ReadingQuestion[];
};

const READING_30_DAYS: ReadingItem[] = [
  {
    day: 1,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 1',
    title: 'Ensuring Our Future Food Supply',
    subtitle: 'Climate change and new diseases threaten the limited varieties of seeds we depend on for food.',
    paragraphs: [
      'Six miles outside the town of Decorah, Iowa, in the USA, an 890-acre stretch of rolling fields and woods called Heritage Farm is letting its crops go to seed. Everything about Heritage Farm is in stark contrast to the surrounding acres of intensively farmed fields of corn and soybeans that are typical of modern agriculture. Heritage Farm is devoted to collecting rather than growing seeds. It is home to the Seed Savers Exchange, one of the largest non-government-owned seed banks in the United States.',
      'Heirloom vegetables have become fashionable in the United States and Europe over the past decade, prized by a food movement that emphasizes eating locally and preserving the flavor and uniqueness of heirloom varieties. Found mostly in farmers\' markets and boutique groceries, heirloom varieties have been squeezed out of supermarkets in favor of modern single-variety fruits and vegetables bred to ship well and have a uniform appearance - not to enhance flavor.',
      'Food variety extinction is happening all over the world - and it\'s happening fast. Experts estimate that, in total, we have lost more than 50 percent of the world\'s food varieties over the past century. A fungus called Ug99 is spreading across wheat crops, and Rick Ward warns a famine could follow in parts of Asia and Africa. The population of the world is expected to reach nine billion by 2045, increasing the urgent need to secure food yield.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Heritage Farm is different from most other nearby farms.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Supermarkets want fruit and vegetables to be standard in their [blank].',
        answer: 'appearance',
      },
      {
        id: 'q3',
        prompt: 'Experts estimate we have lost more than [blank] of the world\'s food varieties over the past century.',
        answer: '50 percent',
      },
      {
        id: 'q4',
        prompt: 'Rick Ward believes the threat to food supplies in Asia and Africa might lead to a [blank].',
        answer: 'famine',
      },
    ],
  },
  {
    day: 2,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 2',
    title: "Bodie: America's Most Famous Ghost Town",
    subtitle: 'Gold mining, preservation and wildlife in an abandoned Sierra Nevada town.',
    paragraphs: [
      'Situated in a sagebrush-covered valley in the eastern foothills of the Sierra Nevada mountain range, the old gold-mining town, once busy with life, began in the 1870s when prospective miners arrived in the town in hopes of finding gold and becoming wealthy. By the 1940s, the gold was gone and the last mine closed. Today, not many structures remain in Bodie there is about 20 percent of the number that stood in the 1870s when the town had up to 8,000 inhabitants.',
      'In the 1870s, thirty mines were built and began producing large pieces of gold in large quantities. Extraction of smaller amounts required electricity, and chemical processing used mercury over copper sheets, then potassium cyanide and zinc trays.',
      'According to Charley Spiller, a Bodie maintenance mechanic, the greatest enemies of preservation are wind and snow. Meanwhile, wild animals and microbes thrive in the remains, and cultural geographer Dydia DeLyser notes that visitors examine whether items were really left behind by residents.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Bodie is located in a [blank] in the Sierra Nevada.',
        answer: 'valley',
      },
      {
        id: 'q2',
        prompt: 'In the 1870s, it attracted people who wanted to be [blank] in order to get rich.',
        answer: 'miners',
      },
      {
        id: 'q3',
        prompt: 'Many people left Bodie when wild animals started living in their homes.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Some tourists doubt that items in Bodie were really used by people who lived there.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 3,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 3',
    title: 'Indian Classical Music',
    subtitle: 'Origins in the Vedas, tuning systems, notation and traditional instruments.',
    paragraphs: [
      'The origins of Indian classical music can be found in the oldest of scriptures, part of the Hindu tradition, the Vedas. Samaveda, one of the four Vedas, describes music at length. All different forms of these melodies (ragas) are believed to affect various "chakras" in the path of the Kundalini.',
      'Indian classical music has one of the most complex and complete musical systems ever developed. It divides the octave into twelve semitones, with seven basic notes, and is monophonic in nature around a single melody line played over a fixed drone.',
      'While Indian musicians used the Pt. Bhatkhande system based on Devanagari script, a new notation system using symbols has been proposed. Instruments in Carnatic music include flute, veena, mridangam and violin.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Music is believed to have an effect on the human body.',
        answer: 'YES',
        options: ['YES', 'NO', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: '"Chakras" is a name given to energy centres in the path of the [blank].',
        answer: 'Kundalini',
      },
      {
        id: 'q3',
        prompt: 'Indian classical music is monophonic and based around a single [blank] played over a fixed drone.',
        answer: 'melody line',
      },
      {
        id: 'q4',
        prompt: 'The instruments flute, veena and violin are used in [blank] music.',
        answer: 'Carnatic',
      },
    ],
  },
  {
    day: 4,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 4',
    title: 'Alfred Nobel: The Man Behind the Nobel Prize',
    subtitle: 'From nitroglycerine and dynamite to the international prizes established in his will.',
    paragraphs: [
      'Since 1901, the Nobel Prize has been honoring men and women from all corners of the globe for outstanding achievements in physics, chemistry, medicine, literature, and for work in peace. Alfred Nobel wrote his last will in 1895.',
      'Sent abroad for training in chemical engineering, Nobel met Italian chemist Ascanio Sobrero in Paris, who had invented nitroglycerine. After explosions in Stockholm, Nobel moved experiments to Lake Mälaren, invented dynamite and a detonator, and alongside the pneumatic drill dramatically lowered construction costs.',
      'Influenced by peace advocate Bertha von Suttner and his lifetime interests, Nobel left his fortune to establish the Nobel Foundation after his death in 1896.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The first Nobel Prize was awarded in 1895.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Nobel was an unsuccessful businessman.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Nobel was sent abroad to be trained in [blank].',
        answer: 'chemical engineering',
      },
      {
        id: 'q4',
        prompt: 'The Nobel Foundation was established after the death of Nobel.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 5,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 5',
    title: 'Numeracy: Can Animals Tell Numbers?',
    subtitle: 'Experiments with monkeys, salamanders, mosquitofish, bees and chicks.',
    paragraphs: [
      'In studies led by Elizabeth Brannon, rhesus monkeys and university students compared sets of geometrical objects and made more errors when quantities were close in number.',
      'Salamanders and mosquitofish also rely on ratio, while bees matched chamber shapes up to four shapes. Even three- and four-day-old chicks selected larger groups of objects without prior coaching.',
      'Numerical skills help animals forage for food and even calculate eggs in a nest, as observed in female coots.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Primates are better at identifying the larger of two numbers if one is much bigger than the other.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'The experiment with chicks suggests that some numerical ability exists in newborn animals.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Bees matched chamber shapes to find [blank].',
        answer: 'sugar water',
      },
      {
        id: 'q4',
        prompt: 'When assessing the number of eggs in their nest, coots take into account those of other birds.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 6,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 6',
    title: 'Trends in the Indian Fashion and Textile Industries',
    subtitle: 'Evolution of Indian fashion from the 1950s to modern global textile trade.',
    paragraphs: [
      'During the 1950s, Indian fashion valued style and fabric over famous labels, and women took pride in getting a bargain from skilled tailors.',
      'Through the 1960s, 1970s, 1980s and 1990s, fashion shifted from new fabrics and exports to designer stores, masculine contours, showy outfits and a return to ethnic wear.',
      'At the start of the 21st century, India\'s cheaper skilled workforce, cotton and silk production, and craft traditions in Chapa, Surat and southern India strengthened its global role.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'In the 1950s, there were no well-known designers, models or [blank].',
        answer: 'labels',
      },
      {
        id: 'q2',
        prompt: 'At the start of the 21st century, key elements in the Indian fashion industry changed.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Conditions in India are generally well suited to the manufacture of clothing.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Some types of Indian craftwork which are internationally popular had humble origins.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 7,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 7',
    title: 'The Economic Importance of Coral Reefs',
    subtitle: 'Livelihoods, seasonal food security and sustainable tourism around coral reefs.',
    paragraphs: [
      'Many coastal communities depend on coral reefs for livelihoods, protection from waves, and accessible reef-gleaning by women, children and the elderly.',
      'Reef resources act as a resource bank and seasonal buffer when farming is low, such as keeping giant clams or conserving sea cucumbers during rough weather.',
      'Scuba diving and eco-tourism bring income and jobs, though poorly planned development can cause conflict with local fishers if sustainability is ignored.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Involvement in coral-reef-based occupations raises the status of women.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Coral reefs provide a less constant source of income than near-shore seas.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Coral reefs can act as a seasonal back-up when [blank] products are insufficient.',
        answer: 'agricultural',
      },
      {
        id: 'q4',
        prompt: 'Poorly planned development can create [blank] with local fishers.',
        answer: 'conflict',
      },
    ],
  },
  {
    day: 8,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 8',
    title: 'Sport Science in Australia',
    subtitle: 'From post-war PE teacher training to modern sport business and community health.',
    paragraphs: [
      'Undergraduate courses in human movement and sport science in Australia began after World War II to prepare Physical Education (PE) teachers when many recruits were declared unfit.',
      'Later, a surplus of PE graduates prompted degrees in recreation, sport management, marketing, coaching and sport psychology as sport became a major business.',
      'With rising medical costs, governments increasingly look to sport and exercise graduates to promote active lifestyles and community health.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Sport is generally regarded as a profitable area for investment.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'The range of career opportunities available to sport graduates is increasing.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Governments have been focusing too much attention on preventative medicine.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'It is inevitable that government priorities for health spending will change.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 9,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 9',
    title: 'Australian Culture and Culture Shock',
    subtitle: 'Cultural values in Australia and the four stages of adapting to a new environment.',
    paragraphs: [
      'Price notes that Australians value independence, personal choice, equal status and a balance between work and leisure, while keeping money and personal matters private.',
      'Kohls describes culture shock in four stages: the honeymoon stage with excitement and similarities, followed by the rejection stage marked by frustration and homesickness.',
      'In the third stage, newcomers interpret subtle cultural clues and develop problem-solving skills, leading to adaptation and self-confidence in the fourth stage.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Australian teachers will suggest alternatives to students rather than offer one solution.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Australians use people\'s first names so that everyone feels their status is similar.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'It is acceptable to discuss financial issues with people you do not know well.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'In the third stage, a newcomer develops [blank].',
        answer: 'problem-solving skills',
      },
    ],
  },
  {
    day: 10,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 10',
    title: 'Pulling Strings to Build Pyramids',
    subtitle: 'Testing the idea that wind power and kites could help lift heavy stone blocks.',
    paragraphs: [
      'Maureen Clemmons wondered whether an ancient Egyptian hieroglyph showed ropes connected to a giant kite used to lift heavy loads.',
      'Aeronautics professor Morteza Gharib and student Emilio Graff tested a 40-square-metre nylon sail and pulley system with a 33.5-tonne column, finding a strong initial lift force.',
      'Ancient Egyptians had skills as sailors and used wooden pulleys, while a wooden artefact at Saqqara and historical uses of kites show their potential even in modern construction.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'It is generally believed that large numbers of people were needed to build the pyramids.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Gharib and Graff tested their theory before applying it.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'The success of the actual experiment was due to the high speed of the wind.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'The team decided that it was possible to use kites to raise very heavy stones.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 11,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 11',
    title: 'The Effects of Light on Plant and Animal Species',
    subtitle: 'Photoperiodism, seasonal cues and photosynthesis in nature.',
    paragraphs: [
      'Light serves both as a cue for daily and seasonal rhythms—such as photoperiodism in birds and plants—and as an energy source for growth.',
      'Short-day, long-day and day-neutral plants respond differently to day length and rainfall, while bamboos like Chusquea abietifolia flower and die on long cycles.',
      'Photosynthesis rates vary with light intensity, and plants are classified into shade-tolerant and shade-intolerant species in forestry and horticulture.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'There is plenty of scientific evidence to support photoperiodism.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Plants which do not respond to light levels are referred to as [blank].',
        answer: 'day-neutral plants',
      },
      {
        id: 'q3',
        prompt: 'Desert annuals respond to [blank] as a signal for reproduction.',
        answer: 'rainfall',
      },
      {
        id: 'q4',
        prompt: 'Tolerance to shade is one criterion for the [blank] of plants in forestry and horticulture.',
        answer: 'classification',
      },
    ],
  },
  {
    day: 12,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 12',
    title: 'The Impact of the Potato',
    subtitle: 'From South America and Incan chuchu to Europe and population growth.',
    paragraphs: [
      'Cultivated in South America thousands of years ago, the potato was preserved by the Incas as chuchu and encountered by Spanish explorers in Peru in 1532.',
      'Across Europe, suspicion and prejudice initially limited acceptance until rulers such as Louis XVI and Frederick the Great encouraged cultivation during food shortages.',
      'In industrialising Britain and especially Ireland, high-yielding potatoes helped feed growing populations with little investment or labour.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The early Spanish called the potato by the Incan name "Chuchu".',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Peasants at that time did not like to eat potatoes because they were ugly.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Frederick realised the potential of the potato but he had to handle the [blank] against potatoes from ordinary people.',
        answer: 'prejudice',
      },
      {
        id: 'q4',
        prompt: 'The potato\'s high yields helped the poorest farmers to produce more healthy food almost without [blank].',
        answer: 'investment',
      },
    ],
  },
  {
    day: 13,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 13',
    title: 'Collecting as a Hobby',
    subtitle: 'Financial, social, educational and psychological reasons behind collecting.',
    paragraphs: [
      'Collectors gather items ranging from stamps and postcards to antiques and train numbers for profit, social connection, or a lifelong search for a rare piece.',
      'Collections of stamps, fossils, railway data and dolls have educational value and can reflect cultural ideas or give collectors a sense of order and control.',
      'Collecting often conveys individualism and passion, offering personal fulfilment beyond ordinary pastimes.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Collectors may get a feeling of [blank] from buying and selling items.',
        answer: 'triumph',
      },
      {
        id: 'q2',
        prompt: 'Searching for something particular may prevent people from feeling their life is completely [blank].',
        answer: 'aimless',
      },
      {
        id: 'q3',
        prompt: 'Someone who collects unusual objects may want others to think he or she is also unusual.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Collecting gives a feeling that other hobbies are unlikely to inspire.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 14,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 14',
    title: 'The Life and Work of Marie Curie',
    subtitle: 'Pioneering research on radioactivity, two Nobel Prizes and medical applications.',
    paragraphs: [
      'Born Maria Sklodowska in Warsaw in 1867, Marie Curie financed her sister Bronia\'s medical studies before studying at the Sorbonne in Paris.',
      'Working with Pierre Curie on pitchblende, she discovered polonium and radium, and in 1911 won a second Nobel Prize in Chemistry for isolating pure radium.',
      'During World War I she helped develop mobile X-radiography units ("Little Curies") and later built up radium stocks that supported later nuclear discoveries.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Marie Curie\'s husband was a joint winner of both Marie\'s Nobel Prizes.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Marie was able to attend the Sorbonne because of her sister\'s financial contribution.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Marie and Pierre Curie\'s research into the radioactivity of the mineral known as [blank] led to the discovery of two new elements.',
        answer: 'pitchblende',
      },
      {
        id: 'q4',
        prompt: 'During her research, Marie Curie was exposed to radiation and as a result she suffered from [blank].',
        answer: 'leukaemia',
      },
    ],
  },
  {
    day: 15,
    sourceBook: 'Volume 1',
    textLabel: 'TEXT 15',
    title: 'The Megafires of California',
    subtitle: 'Why wildfires have grown larger and how emergency response has improved.',
    paragraphs: [
      'Megafires in the western United States burn 500,000 acres or more, spreading hotter, faster and more erratically than in the past.',
      'Below-normal precipitation, accumulated underbrush, higher temperatures, longer fire seasons and housing expansion into fire-prone areas all fuel the trend.',
      'California has upgraded equipment, command-and-control communication, building codes and evacuation procedures to improve coordination and safety.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The amount of open space in California has diminished over the last ten years.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Many experts believe California has made little progress in readying itself to fight fires.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Personnel in the past have been criticised for mishandling fire containment.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'More brush acts as [blank] for megafires.',
        answer: 'fuel',
      },
    ],
  },
  {
    day: 16,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 1',
    title: 'The Clipper Races: an era of competition between cargo ships',
    subtitle: 'How fast sailing clippers competed to bring fresh tea harvests from China to Britain.',
    paragraphs: [
      'During the seventeenth and eighteenth centuries, the British East India Company had the monopoly on trade with China and India, prioritizing large cargo capacity over speed on slow East Indiamen.',
      'After losing its monopoly in 1834, free trade and consumer demand for fresh tea sparked fast clipper ships with tall masts and numerous sails, notably when British ship Challenger beat Challenge to London in 1852.',
      'Opening new Chinese trading ports like Fouchow intensified races around the Cape of Good Hope and up the River Thames with tugs, motivated by cargo premiums and crew pride.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'In the seventeenth and eighteenth centuries, the British East India Company faced a lot of competition.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'At best, voyages of the East Indiamen to China and back took nearly two years to complete.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Clipper ships were remarkable for the number of [blank] they had.',
        answer: 'sails',
      },
      {
        id: 'q4',
        prompt: 'Competition increased when additional Chinese trading [blank] were established.',
        answer: 'ports',
      },
    ],
  },
  {
    day: 17,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 2',
    title: 'The Development of the Silk Industry',
    subtitle: 'From imperial robes and currency in ancient China to global production.',
    paragraphs: [
      'Discovered in China over 4,500 years ago, silk was first reserved for royalty before spreading across society and serving in musical instruments, fishing strings and luxury paper.',
      'During the Han dynasty, silk became a form of currency for taxes and wages, while archaeological finds in Egypt and Dunhuang show early trade along the Silk Road.',
      'Secrecy ended gradually as silkworm cultivation reached Korea, India, the Byzantine Empire around 550 AD, Persia and later Italy, with China again leading global silk output.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The emperor wore [blank] silk indoors.',
        answer: 'white',
      },
      {
        id: 'q2',
        prompt: 'Silk was used as payment of [blank] as well as for wages and rewards.',
        answer: 'taxes',
      },
      {
        id: 'q3',
        prompt: 'Their first sight of silk created fear among Roman soldiers.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Silk was produced in the Middle East several centuries before it was produced in Europe.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 18,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 3',
    title: 'The Iceman',
    subtitle: 'Scientific discoveries from a 5,000-year-old frozen mummy in the Otztal Alps.',
    paragraphs: [
      'Discovered in 1991 in the Otztal Alps, the Iceman was a man in his mid-40s carrying a copper-bladed ax, fire-starting kit and unfinished weapons, and pollen shows he traveled in spring or early summer.',
      'Scientists now know he was murdered rather than simply dying of exposure, and isotope and mica analyses point to Alpine valleys and the lower Val Venosta.',
      'Studies of his fingernail, whipworm eggs, food remains, mosses such as Neckera complanata, and pine and hornbeam pollen reveal his health and final route.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'By testing the Iceman\'s body, we know where he came from.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'The Iceman has been placed in a [blank] room since 1998.',
        answer: 'refrigerated high-tech',
      },
      {
        id: 'q3',
        prompt: 'There are a variety of mosses and liverworts found around the Iceman such as [blank].',
        answer: 'Neckera complanata',
      },
      {
        id: 'q4',
        prompt: 'The route of the Iceman\'s last movement might not be [blank].',
        answer: 'straight',
      },
    ],
  },
  {
    day: 19,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 4',
    title: 'The Pesticide-Free Village',
    subtitle: 'How Punukula overcame chemical debt and pesticide damage using neem.',
    paragraphs: [
      'When cotton farming arrived in Punukula around 20 years ago, reliance on commercial seeds, fertilisers and insecticides led to resistant pests, soil degradation and growing debt.',
      'With support from SECURE and Non-Pesticide Management (NPM), villagers turned to neem—grinding seeds soaked overnight into a spray and using neem cake as an organic fertiliser.',
      'By the end of 2000 all cotton farmers in Punukula used NPM, women earned income from neem seeds, and in 2004 the village was declared pesticide-free.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Cotton growing was expected to raise more money than other crops.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'At first, the farmers failed to notice the negative effects on their fields of pesticide use.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'In which year did farmers finally stop using chemicals on cotton crops in Punukula?',
        answer: '2000',
      },
      {
        id: 'q4',
        prompt: 'What project do the authorities in Punukula hope to set up in the future?',
        answer: 'water purification',
      },
    ],
  },
  {
    day: 20,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 5',
    title: 'The Story of Tea',
    subtitle: 'From Chinese legends and tea taxes to clippers, India and steamships.',
    paragraphs: [
      'Tea drinking became established in China centuries before reaching Europe, with Lu Yu writing the Tea Classic in the eighth century and Buddhist monks introducing tea to Japan.',
      'Dutch traders shipped the first commercial consignment to Holland in 1606, while heavy taxes in Britain fuelled smuggling and adulteration until William Pitt cut the tax in 1784.',
      'After the East India Company lost its monopoly in 1834, tea cultivation expanded in India and fast clippers raced until the Suez Canal favoured steamships.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Tea was carried from China to Europe actually by the [blank].',
        answer: 'Dutch',
      },
      {
        id: 'q2',
        prompt: 'The British government had to cut down the taxation on tea due to the serious crime of [blank].',
        answer: 'smuggling',
      },
      {
        id: 'q3',
        prompt: 'Tea was planted in [blank] besides China in the 19th century.',
        answer: 'India',
      },
      {
        id: 'q4',
        prompt: 'Initial problems occurred when tea was planted outside China by the East India Company.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
  {
    day: 21,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 6',
    title: 'The Tuatara of New Zealand',
    subtitle: 'Ancient Sphenodontia reptiles, island habitats and conservation success.',
    paragraphs: [
      'Tuatara are the only living members of Sphenodontia, with two surviving species in New Zealand distinguished by anatomical traits such as skull openings and blood haemoglobin.',
      'Females lay 6–10 eggs that incubate for about a year, hatchlings care for themselves, and adults can live to at least 80 years as nocturnal burrow-dwellers and carnivores.',
      'After Pacific rats and predators reduced mainland populations, island sanctuaries and rat-eradication programmes helped tuatara populations recover and thrive.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The two living species of tuatara look alike.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Once they have hatched, young tuatara have to look after themselves.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Many tuatara live to at least [blank] years old.',
        answer: '80',
      },
      {
        id: 'q4',
        prompt: 'Tuatara eat young [blank] that live in the same burrows, invertebrates and reptiles.',
        answer: 'seabirds',
      },
    ],
  },
  {
    day: 22,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 7',
    title: 'The Wonder Plant',
    subtitle: 'Ecological roles, economic value and habitat threats facing bamboo.',
    paragraphs: [
      'Bamboo is vital to wildlife such as mountain gorillas and to local people, yet forest clearing for commercial plantations is shrinking bamboo ranges.',
      'With rhizome roots preventing soil erosion and mass flowering creating patches for plant diversity, bamboo also supports flooring, construction, paper and local livelihoods.',
      'Conservationists warn that habitat loss—rather than bamboo\'s inherent strength—is the main danger, calling for better conservation focus.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Some people do not regard bamboo as an endangered plant species.',
        answer: 'B',
        options: ['A', 'B', 'C', 'D'],
      },
      {
        id: 'q2',
        prompt: 'A scarcity of bamboo places certain wildlife under threat.',
        answer: 'A',
        options: ['A', 'B', 'C', 'D'],
      },
      {
        id: 'q3',
        prompt: 'What ecological problem do the roots of bamboo help to control?',
        answer: 'soil erosion',
      },
      {
        id: 'q4',
        prompt: 'Which bamboo product is undergoing market expansion?',
        answer: 'paper',
      },
    ],
  },
  {
    day: 23,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 8',
    title: 'What Lucy Taught Us',
    subtitle: 'Insights into bipedalism, diet, tools and growth from a 3.5-million-year-old fossil.',
    paragraphs: [
      'Discovered by Donald Johanson in Afar, Ethiopia in 1974, the 3.5-million-year-old skeleton named Lucy combined ape-like skull and jaw traits with evidence of upright walking.',
      'Tooth remains and nearby fossilised crocodile and turtle eggs show early humans expanded their diet, while bone marks suggest stone tool use.',
      'Lucy\'s fused bones and wisdom teeth indicate she matured and reached adulthood faster than modern humans.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Donald Johanson was uncertain about the nature of the elbow bone he found in Afar.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Several bones were found by Donald Johanson at the same site in Afar.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Lucy probably moved to the [blank] in search of food.',
        answer: 'ground',
      },
      {
        id: 'q4',
        prompt: 'Modern-day humans have a longer [blank] than Lucy did.',
        answer: 'childhood',
      },
    ],
  },
  {
    day: 24,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 9',
    title: 'Why Good Ideas Fail',
    subtitle: 'Lessons from a fictional retail case study on consumer emotions and identity.',
    paragraphs: [
      'TF launched NextStage stores aimed at consumers aged 60+ with practical gadgets and a coffee shop, but stores remained empty by 2009 because shoppers disliked feeling reminded of ageing.',
      'Donna Sturgess explains that emotional associations and subconscious feelings drive purchases, as seen in how Alli used a supportive name and reusable container.',
      'Alex Lee notes that consumers are drawn to aspirational identities and universal design rather than labels that single out age or infirmity.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The TF NextStage stores planned to sell products to make life easier for older people.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'TF\'s market research indicated that people liked the products.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'TF NextStage customers liked the atmosphere in the new stores.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Company executives should follow their [blank].',
        answer: 'instincts',
      },
    ],
  },
  {
    day: 25,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 10',
    title: 'Why Should We Study History?',
    subtitle: 'Perspectives from historians and philosophers on self-knowledge, society and evidence.',
    paragraphs: [
      'Historians and thinkers such as Arnold Toynbee, Diane Ravich, John Dewey and Friedrich Nietzsche highlight how history builds self-awareness, judgment, understanding of the present and role models.',
      'Hegel and Spengler viewed historical change differently, while Southgate, Furay and Salevouris show how shared memory gives a society identity, tolerance and perspective.',
      'Studying history also trains learners to critically examine and evaluate evidence across academic and professional life.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Peter N. Stearns believes that the study of history helps people to avoid [blank] with the society they live in.',
        answer: 'conflict',
      },
      {
        id: 'q2',
        prompt: 'Southgate compares societies with [blank].',
        answer: 'individuals',
      },
      {
        id: 'q3',
        prompt: 'Furay and Salevouris believe ignorance of history is like suffering from [blank].',
        answer: 'amnesia',
      },
      {
        id: 'q4',
        prompt: 'One educational benefit of studying history is the ability to analyse [blank].',
        answer: 'evidence',
      },
    ],
  },
  {
    day: 26,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 11',
    title: 'A Brief History of Humans and Food',
    subtitle: 'Cooking, agriculture and food preservation from ancient times to modern freezing.',
    paragraphs: [
      'Cooking makes many plants edible by breaking down plant secondary compounds and improves energy gain relative to chewing effort.',
      'Agriculture around 10,500 years ago enabled larger populations, record-keeping and preservation methods such as smoking, drying, fermentation and salting.',
      'Later innovations in canning and rapid freezing—pioneered by Appert, Durand and Birdseye—helped preserve flavour, texture and a wide variety of foods.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'According to Darwin, cooking was the most significant development in human history.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Eating cooked food is more energy efficient than eating raw food.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Early methods of food preservation included smoking, drying, and combining food with acid or [blank].',
        answer: 'salt',
      },
      {
        id: 'q4',
        prompt: 'Nicholas Appert put food into containers made of [blank].',
        answer: 'glass',
      },
    ],
  },
  {
    day: 27,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 12',
    title: 'A Brief Introduction to Pepper',
    subtitle: 'Botany, medicinal traditions and the high medieval value of peppercorns.',
    paragraphs: [
      'Classified in the Piper genus by Carl Linnaeus, pepper grows on climbing vines in warm, humid tropical areas, with black, white and pink peppercorns harvested at different stages.',
      'Both ancient Romans and India\'s Ayurvedic tradition valued pepper in food and medicine for pain, fever, poison and tooth decay.',
      'In medieval Europe, pepper was so costly that it was guarded in wardrobes and used in trade and payment, while workers had clothing without pockets to prevent theft.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'Machines are used to harvest pepper berries.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'White pepper berries are riper than black pepper berries when they are picked.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Pink peppercorns are more expensive to buy than other varieties.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'People who worked with pepper had to wear clothes without [blank].',
        answer: 'pockets',
      },
    ],
  },
  {
    day: 28,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 13',
    title: "A Survivor's Story",
    subtitle: 'How the morepork owl survived while other native species faced threats in New Zealand.',
    paragraphs: [
      'While the larger laughing owl became extinct around the start of the 20th century, the smaller morepork has survived in New Zealand with silent fringed feathers and acute senses.',
      'Moreporks nest in hollows, plants or rocks, incubate eggs for 20 to 30 days, and hunt invertebrates, birds and mice at night.',
      'Conservation monitoring helps protect moreporks from predators and indirect pesticide poison, while in Maori tradition the ruru call held cultural and spiritual meaning.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The Polynesian rat had a negative effect on the number of laughing owls.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'The laughing owl was larger than the morepork.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Rats pose a risk to young moreporks.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Can be chased away by other birds during the [blank].',
        answer: 'day',
      },
    ],
  },
  {
    day: 29,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 14',
    title: 'Advertising Needs Attention',
    subtitle: 'Attentional blink, information overload and why ads often miss the brain.',
    paragraphs: [
      'Consumer psychologist Jane Raymond studies how subtle visual features and design help products stand out amid constant daily advertising messages.',
      'Research by Jamie Rayner shows many advertisements fail to leave a lasting impression because of "attentional blink" and attentional overload.',
      'Raymond advises clear, concise messages rather than cramming too much information or interrupting demanding tasks with intrusive ads.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'According to Jamie Rayner, the reason that most products are discontinued is that advertising fails to attract consumers.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q2',
        prompt: 'Jamie Rayner shows that people are no longer influenced by traditional advertisements.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'Jane Raymond suggests that a product should be advertised in as many ways as possible.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'What group of consumers were specifically targeted in Jamie Rayner\'s research?',
        answer: 'regular commuters',
      },
    ],
  },
  {
    day: 30,
    sourceBook: 'Volume 3',
    textLabel: 'PASSAGE 15',
    title: 'Answers Underground',
    subtitle: 'Capturing and storing carbon dioxide to slow global warming.',
    paragraphs: [
      'Carbon sequestration aims to capture emissions from power plants and factories and store them underground or in geological formations to slow global warming.',
      'Because fossil fuels still supply most global energy and power demand is rising, scientists examine both the high cost of capturing carbon and storage safety.',
      'Projects in Canada and the North Sea show practical tests, while experts debate ocean impacts, safety monitoring and financing for developing countries.',
    ],
    questions: [
      {
        id: 'q1',
        prompt: 'The cost implications of fitting plants with the necessary equipment.',
        answer: 'D',
        options: ['A', 'B', 'C', 'D', 'E', 'F'],
      },
      {
        id: 'q2',
        prompt: 'Both developing and developed nations have decided to investigate carbon dioxide sequestration.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q3',
        prompt: 'A growing economy will use more power.',
        answer: 'TRUE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
      {
        id: 'q4',
        prompt: 'Capturing carbon dioxide has become financially attractive.',
        answer: 'FALSE',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
      },
    ],
  },
];

const READING_PROGRESS_KEY = 'iqror_30d_reading_done_v1';

function speakText(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-US';
    utt.rate = 0.85;
    window.speechSynthesis.speak(utt);
  } catch {
    // ovoz mavjud bo'lmasa ham davom etadi
  }
}

export default function ReadingPage() {
  const { day, notify } = useDay();

  const currentReading = useMemo(() => {
    const exact = READING_30_DAYS.find((item) => item.day === day);
    return exact ?? READING_30_DAYS[0];
  }, [day]);

  const [vocabWords, setVocabWords] = useState<VocabWord[]>([]);
  const [highlightVocab, setHighlightVocab] = useState(true);
  const [showTranslations, setShowTranslations] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedState, setCheckedState] = useState<Record<string, boolean>>({});
  const [completedDays, setCompletedDays] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(READING_PROGRESS_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  const loadDayVocab = useCallback(async () => {
    const res = await supabase
      .from('vocabulary_words')
      .select('*')
      .eq('day_number', day)
      .order('created_at');
    if (!res.error && res.data) {
      setVocabWords(res.data as VocabWord[]);
    }
  }, [day]);

  useEffect(() => {
    loadDayVocab();
  }, [loadDayVocab]);

  useEffect(() => {
    setAnswers({});
    setCheckedState({});
  }, [day]);

  const markDayCompleted = useCallback(
    (dNum: number) => {
      setCompletedDays((prev) => {
        if (prev.includes(dNum)) return prev;
        const next = [...prev, dNum].sort((a, b) => a - b);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(READING_PROGRESS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    []
  );

  const vocabLookup = useMemo(() => {
    const map = new Map<string, VocabWord>();
    vocabWords.forEach((w) => {
      const key = w.word.trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, w);
    });
    return map;
  }, [vocabWords]);

  const renderHighlightedParagraph = (para: string) => {
    if (!highlightVocab || vocabLookup.size === 0) return para;
    const tokens = para.split(/(\b[A-Za-z-]+\b)/g);
    return tokens.map((part, idx) => {
      const cleanKey = part.toLowerCase();
      const matched = vocabLookup.get(cleanKey);
      if (!matched) {
        return <span key={idx}>{part}</span>;
      }
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            speakText(matched.word);
            notify(
              `${matched.word} — ${matched.translation}`,
              'info'
            );
          }}
          className="mx-0.5 inline cursor-pointer rounded bg-emerald-400/20 px-1 py-0.5 font-semibold text-emerald-200 underline decoration-emerald-400/60 decoration-dashed underline-offset-2 transition hover:bg-emerald-400/35"
        >
          {part}
          {showTranslations ? ` (${matched.translation})` : ''}
        </button>
      );
    });
  };

  const handleCheckAll = () => {
    const nextChecked: Record<string, boolean> = {};
    let rightCount = 0;

    currentReading.questions.forEach((q) => {
      const mine = (answers[q.id] ?? '').trim().toLowerCase();
      const expected = q.answer.trim().toLowerCase();
      const isRight = mine.length > 0 && mine === expected;
      nextChecked[q.id] = isRight;
      if (isRight) rightCount++;
    });

    setCheckedState(nextChecked);

    if (rightCount === currentReading.questions.length) {
      markDayCompleted(day);
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
      notify(`${day}-kun Reading testidagi barcha savollar to‘g‘ri bajarildi!`, 'success');
    } else {
      notify(
        `${day}-kun Reading natijasi: ${rightCount} / ${currentReading.questions.length} to‘g‘ri`,
        'info'
      );
    }
  };

  const handleResetReading = () => {
    setAnswers({});
    setCheckedState({});
    notify(`${day}-kun Reading javoblari tozalandi`, 'info');
  };

  const isDayDone = completedDays.includes(day);
  const doneChallengeCount = completedDays.length;

  return (
    <section className="space-y-7">
      {/* Yuqori 30 kunlik Reading Challenge sarlavhasi */}
      <div className="rich-card rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0a2540]/90 to-[#0d3b2e]/90 p-6 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
            <BookOpen className="h-3.5 w-3.5" /> 30 kunlik Reading Challenge · {currentReading.sourceBook} ({currentReading.textLabel})
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3.5 py-1 text-xs font-bold text-amber-200">
            Bajarilgan kunlar: {doneChallengeCount} / 30
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-tight text-white sm:text-3xl">
              {day}-kun Reading: {currentReading.title}
            </h1>
            {currentReading.subtitle && (
              <p className="mt-1 text-sm text-white/75">{currentReading.subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => speakText(currentReading.paragraphs.join(' '))}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-bold uppercase text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Volume2 className="h-4 w-4" />
              <span>Matnni o‘qish</span>
            </button>

            <button
              type="button"
              onClick={() => setHighlightVocab((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold uppercase transition ${
                highlightVocab
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                  : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              <Highlighter className="h-4 w-4" />
              <span>Lug‘at so‘zlari ({vocabWords.length})</span>
            </button>

            {highlightVocab && (
              <button
                type="button"
                onClick={() => setShowTranslations((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white/85 transition hover:bg-white/20"
              >
                {showTranslations ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showTranslations ? 'Tarjimani yashir' : 'Tarjimani ko‘rsat'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Asosiy Reading matni va savollar */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Matn qismi */}
        <div className="rich-card space-y-4 rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0a2540]/90 to-[#071928]/95 p-6 text-white">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <FileText className="h-4 w-4" /> Reading Passage · {currentReading.sourceBook}
            </span>
            {isDayDone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Yakunlangan
              </span>
            )}
          </div>

          <div className="space-y-4 text-sm leading-relaxed text-white/90 sm:text-base">
            {currentReading.paragraphs.map((para, pIdx) => (
              <p key={pIdx}>{renderHighlightedParagraph(para)}</p>
            ))}
          </div>
        </div>

        {/* Savollar va tekshirish */}
        <div className="rich-card space-y-5 rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0a2540]/90 to-[#0d3b2e]/90 p-6 text-white">
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-lg font-bold text-emerald-300">
              {day}-kun Reading savollari ({currentReading.questions.length} ta)
            </h2>
            <p className="mt-0.5 text-xs text-white/65">
              Javoblarni kiriting yoki tanlang, so‘ng “Tekshirish” tugmasini bosing.
            </p>
          </div>

          <div className="space-y-4">
            {currentReading.questions.map((q, qIdx) => {
              const userVal = answers[q.id] ?? '';
              const isChecked = q.id in checkedState;
              const isCorrect = !!checkedState[q.id];

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 transition ${
                    !isChecked
                      ? 'border-white/10 bg-slate-950/45'
                      : isCorrect
                        ? 'border-emerald-400/50 bg-emerald-500/10'
                        : 'border-rose-400/50 bg-rose-500/10'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">
                    <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                      {qIdx + 1}
                    </span>
                    {q.prompt}
                  </div>

                  {q.options ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {q.options.map((opt) => {
                        const activeOpt = userVal === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                              setCheckedState((prev) => {
                                const copy = { ...prev };
                                delete copy[q.id];
                                return copy;
                              });
                            }}
                            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold uppercase transition ${
                              activeOpt
                                ? 'bg-emerald-500 text-slate-950 shadow'
                                : 'border border-white/15 bg-white/10 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={userVal}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAnswers((prev) => ({ ...prev, [q.id]: val }));
                        setCheckedState((prev) => {
                          const copy = { ...prev };
                          delete copy[q.id];
                          return copy;
                        });
                      }}
                      placeholder="Javobni kiriting..."
                      className="mt-3 w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-sm text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
                    />
                  )}

                  {isChecked && (
                    <div className="mt-2.5 text-xs font-bold">
                      {isCorrect ? (
                        <span className="text-emerald-300">✓ To‘g‘ri</span>
                      ) : (
                        <span className="text-rose-300">
                          ✕ Noto‘g‘ri · To‘g‘ri javob: <b className="text-white">{q.answer}</b>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleResetReading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold uppercase text-white/80 transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Tozalash</span>
            </button>

            <button
              type="button"
              onClick={handleCheckAll}
              className="cursor-pointer rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-950 shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-400 active:scale-95"
            >
              Tekshirish
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
