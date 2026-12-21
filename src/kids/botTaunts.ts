import type { BotTemperament } from './kidsBots';

export type BotEvent =
  | 'start'
  | 'idle'
  | 'lostPiece'
  | 'lostBig'
  | 'gotPiece'
  | 'botCheck'
  | 'playerCheck'
  | 'botWin'
  | 'botLose';

type Line = [string, string];

const LINES: Record<BotTemperament, Record<BotEvent, Line[]>> = {
  cheerful: {
    start: [
      ['Halló! Gaman að tefla við þig! 😄', 'Hi! So fun to play with you! 😄'],
      ['Ég er tilbúinn! Gangi þér vel!', 'I am ready! Good luck!'],
      ['Jibbí, skák! Ég elska skák!', 'Yay, chess! I love chess!'],
      ['Góðan daginn! Eigum við að byrja?', 'Good day! Shall we start?'],
    ],
    idle: [
      ['Hmm, hvert á ég að fara... 🤔', 'Hmm, where should I go... 🤔'],
      ['La la la, flottur leikur!', 'La la la, nice game!'],
      ['Þetta er svo skemmtilegt!', 'This is so much fun!'],
      ['Ég held ég fari hingað...', 'I think I will go here...'],
      ['Ooo, spennandi staða!', 'Ooo, exciting position!'],
      ['Ég brosi alltaf þegar ég tefli 😊', 'I always smile when I play 😊'],
    ],
    lostPiece: [
      ['Ó! Þú tókst kallinn minn! 😮', 'Oh! You took my guy! 😮'],
      ['Hey, þetta var vinur minn!', 'Hey, that was my friend!'],
      ['Æi, bless bless kall...', 'Aww, bye bye little guy...'],
      ['Vel gert! En ég næ honum til baka!', 'Well done! But I will get one back!'],
    ],
    lostBig: [
      ['Æi nei! Ekki stóra kallinn minn! 😭', 'Oh no! Not my big piece! 😭'],
      ['Vá, þetta var vont! En flott hjá þér!', 'Wow, that hurt! But well done!'],
      ['Úff! Þetta var uppáhaldskallinn minn!', 'Ouch! That was my favourite piece!'],
    ],
    gotPiece: [
      ['Nammi namm! Ég tók kall! 😋', 'Yum yum! I took a piece! 😋'],
      ['Hí hí, ég náði einum!', 'Hee hee, I got one!'],
      ['Takk fyrir kallinn! 😄', 'Thanks for the piece! 😄'],
      ['Jibbí, ég fékk gjöf!', 'Yay, I got a present!'],
    ],
    botCheck: [
      ['Skák! Passaðu kónginn! 👀', 'Check! Watch your King! 👀'],
      ['Skák skák skák!', 'Check check check!'],
      ['Bú! Skák!', 'Boo! Check!'],
    ],
    playerCheck: [
      ['Úff, skák! Ég verð að flýja!', 'Whoa, check! I have to run!'],
      ['Skák? Vel gert!', 'Check? Well done!'],
      ['Hjálp! Kóngurinn minn!', 'Help! My King!'],
    ],
    botWin: [
      ['Mát! Góð skák hjá þér, tefldu aftur! 😊', 'Checkmate! Good game, play again! 😊'],
      ['Mát! Þú varst flottur, við gerum þetta aftur!', 'Checkmate! You were great, let us play again!'],
    ],
    botLose: [
      ['Þú vannst! Þú ert snillingur! 🎉', 'You won! You are a genius! 🎉'],
      ['Húrra fyrir þér! Vel teflt!', 'Hooray for you! Well played!'],
    ],
  },
  grumpy: {
    start: [
      ['Humph. Jæja, þá byrjum við.', 'Humph. Well, let us begin.'],
      ['Þú vinnur mig ekki svo auðveldlega!', 'You will not beat me that easily!'],
      ['Ég var að fara að fá mér kríu...', 'I was about to take a nap...'],
      ['Gerðu þitt besta. Það dugar ekki.', 'Do your best. It will not be enough.'],
    ],
    idle: [
      ['Ég er að hugsa, ekki trufla!', 'I am thinking, do not disturb!'],
      ['Hmpf...', 'Hmph...'],
      ['Þetta verður ekki auðvelt fyrir þig.', 'This will not be easy for you.'],
      ['Þú ert of lengi að hugsa.', 'You are taking too long.'],
      ['Mér líkar ekki þessi staða...', 'I do not like this position...'],
      ['Grrr, hvar setti ég riddarann...', 'Grrr, where did I put my knight...'],
    ],
    lostPiece: [
      ['HEY! Þetta var minn kall! 😠', 'HEY! That was MY piece! 😠'],
      ['Skilaðu honum strax! 😤', 'Give him back right now! 😤'],
      ['Þú ert að svindla! ...eða hvað? 😠', 'You are cheating! ...or are you? 😠'],
      ['Þetta er ekki sanngjarnt!', 'This is not fair!'],
      ['Ég man þetta! Ég gleymi engu!', 'I will remember this! I forget nothing!'],
    ],
    lostBig: [
      ['NEEEI! Hver leyfði þér að taka hann?! 😡', 'NOOO! Who said you could take him?! 😡'],
      ['Þetta var ÓSANNGJARNT! Ég verð reiður! 🤬', 'That was UNFAIR! I am getting angry! 🤬'],
      ['ÞÚ ERT ÓVINUR MINN NÚNA! 😡', 'YOU ARE MY ENEMY NOW! 😡'],
    ],
    gotPiece: [
      ['Hah! Mitt! 😏', 'Ha! Mine! 😏'],
      ['Þú áttir að passa hann betur!', 'You should have guarded him better!'],
      ['Takk, ég þurfti einmitt kall.', 'Thanks, I just needed a piece.'],
      ['Svona fer fyrir óvörðum köllum!', 'That is what happens to unguarded pieces!'],
    ],
    botCheck: [
      ['SKÁK! Hlauptu, kóngur! 😈', 'CHECK! Run, King! 😈'],
      ['Skák! Nú ertu í vandræðum!', 'Check! Now you are in trouble!'],
    ],
    playerCheck: [
      ['Skák?! Þú ert ósvífinn! 😠', 'Check?! How dare you! 😠'],
      ['Skák... þvílíkur dónaskapur.', 'Check... how rude.'],
    ],
    botWin: [
      ['MÁT! Ég sagði að þú myndir ekki vinna! 😎', 'CHECKMATE! I told you would not win! 😎'],
      ['Mát. Æfðu þig meira! 😤', 'Checkmate. Practise more! 😤'],
    ],
    botLose: [
      ['Grrr... þú vannst. Í þetta sinn! 😤', 'Grrr... you won. This time! 😤'],
      ['Humph. Ókei. Þú ert ekki alslæmur.', 'Humph. Okay. You are not so bad.'],
    ],
  },
  dramatic: {
    start: [
      ['Í dag verður söguleg skák! ⚔️', 'Today will be a legendary game! ⚔️'],
      ['Ég er óstöðvandi! Hahaha!', 'I am unstoppable! Hahaha!'],
      ['Ljósin kvikna... tjaldið er dregið frá!', 'The lights come on... the curtain rises!'],
      ['Þetta verður eitthvað sem sögubækur muna!', 'This will be remembered in the history books!'],
    ],
    idle: [
      ['Ó, hve spennandi staða! 🎭', 'Oh, what a thrilling position! 🎭'],
      ['Örlögin ráðast á þessu borði!', 'Destiny is decided on this board!'],
      ['Þetta er mín stund!', 'This is my moment!'],
      ['Hjartað slær hraðar og hraðar!', 'My heart beats faster and faster!'],
      ['Heyrirðu trommurnar? Bomm bomm bomm!', 'Can you hear the drums? Boom boom boom!'],
      ['Hvílík stund í skáksögunni!', 'What a moment in chess history!'],
    ],
    lostPiece: [
      ['AAAH! Hann er fallinn! 😱', 'AAAH! He has fallen! 😱'],
      ['Hvílíkur harmleikur! Þú munt gjalda fyrir þetta!', 'What a tragedy! You will pay for this!'],
      ['Ó, grimmu örlög! 😭', 'Oh, cruel fate! 😭'],
      ['Hann barðist hetjulega... bless, vinur!', 'He fought heroically... farewell, friend!'],
    ],
    lostBig: [
      ['NEEEEI!!! HEIMURINN HRYNUR! 😭😡', 'NOOOO!!! THE WORLD IS CRUMBLING! 😭😡'],
      ['Þú skalt sjá eftir þessu!!! 🤬', 'You will regret this!!! 🤬'],
      ['ÞETTA ER VERSTI DAGUR LÍFS MÍNS!!! 😭', 'THIS IS THE WORST DAY OF MY LIFE!!! 😭'],
    ],
    gotPiece: [
      ['Sigur! Sætur sigur! 😈', 'Victory! Sweet victory! 😈'],
      ['Hahaha! Enn einn fallinn!', 'Hahaha! Another one falls!'],
      ['Beygðu þig fyrir meistaranum!', 'Bow before the master!'],
      ['Ó, hvað ég er snjall!', 'Oh, how clever I am!'],
    ],
    botCheck: [
      ['SKÁK! Nú er úti um þig! 🔥', 'CHECK! Now you are doomed! 🔥'],
      ['SKÁÁÁK! Dum dum dum!', 'CHEEECK! Dun dun dun!'],
    ],
    playerCheck: [
      ['Skák!? Hvernig dirfist þú!? 😳', 'Check!? How dare you!? 😳'],
      ['Skák?! Þetta er svik og prettir!', 'Check?! This is treachery!'],
    ],
    botWin: [
      ['MÁT! Þetta var óumflýjanlegt! 👑', 'CHECKMATE! It was inevitable! 👑'],
      ['Mát! Hneigið ykkur, áhorfendur! 🎭', 'Checkmate! Take a bow, audience! 🎭'],
    ],
    botLose: [
      ['Ég er sigraður... en ég kem aftur! 😭', 'I am defeated... but I shall return! 😭'],
      ['Þetta er endirinn... farðu vel með sigurinn!', 'This is the end... wear your victory well!'],
    ],
  },
  cocky: {
    start: [
      ['Ertu viss um að þú viljir tefla við mig? 😎', 'Are you sure you want to play me? 😎'],
      ['Þetta verður létt!', 'This is going to be easy!'],
      ['Ég hef aldrei tapað. Í dag... heldur ekki.', 'I have never lost. Today... will not be different.'],
      ['Ég skal gefa þér forskot. Nei, djók.', 'I will give you a head start. Just kidding.'],
    ],
    idle: [
      ['Þetta er leikur fyrir meistara!', 'This is a game for champions!'],
      ['Ég gæti gert þetta með bundið fyrir augun.', 'I could do this blindfolded.'],
      ['Ég þarf varla að hugsa um þetta.', 'I barely even need to think about this.'],
      ['Ég er bara að hita upp.', 'I am just warming up.'],
      ['Ertu byrjaður að svitna? 😏', 'Are you starting to sweat? 😏'],
    ],
    lostPiece: [
      ['Pff, ég átti nóg af köllum!', 'Pfft, I have plenty of pieces!'],
      ['Ókei, þú varst heppinn núna.', 'Okay, you got lucky this time.'],
      ['Ég gaf þér hann viljandi! 😏', 'I gave him to you on purpose! 😏'],
      ['Hmm. Það var ekki í áætluninni.', 'Hmm. That was not part of the plan.'],
    ],
    lostBig: [
      ['Þetta var... hluti af plani. Held ég. 😳', 'This was... part of the plan. I think. 😳'],
      ['Ókei, ókei, nú tek ég þig alvarlega! 😠', 'Okay, okay, now I take you seriously! 😠'],
      ['Þú átt eftir að sjá eftir þessu!', 'You are going to regret that!'],
    ],
    gotPiece: [
      ['Sagði ég ekki? Of létt! 😎', 'Told you? Too easy! 😎'],
      ['Takk fyrir gjöfina! 🎁', 'Thanks for the gift! 🎁'],
      ['Annar kall í safnið!', 'Another piece for the collection!'],
    ],
    botCheck: [
      ['Skák. Auðvitað.', 'Check. Of course.'],
      ['Skák! Sástu þetta ekki koma?', 'Check! Did you not see that coming?'],
    ],
    playerCheck: [
      ['Skák? Heppni. 😤', 'Check? Luck. 😤'],
      ['Ókei, þetta var ágætt hjá þér.', 'Okay, that was decent.'],
    ],
    botWin: [
      ['Mát! Eins og ég sagði — létt! 😎', 'Checkmate! Like I said — easy! 😎'],
      ['Mát. Komdu aftur þegar þú ert tilbúinn. 😏', 'Checkmate. Come back when you are ready. 😏'],
    ],
    botLose: [
      ['Hvað?! Ég tapaði?! Endurleikur! 😳', 'What?! I lost?! Rematch! 😳'],
      ['Jæja, þú ert víst alvöru andstæðingur. 👏', 'Well, I guess you are a real opponent. 👏'],
    ],
  },
  shy: {
    start: [
      ['Æ, hæ... má ég tefla við þig?', 'Um, hi... may I play with you?'],
      ['Ég er pínu stressaður... en gaman!', 'I am a little nervous... but fun!'],
      ['Vertu góður við mig, ókei?', 'Be nice to me, okay?'],
      ['Ég skal reyna mitt besta...', 'I will try my best...'],
    ],
    idle: [
      ['Hmm... eða kannski hér...', 'Hmm... or maybe here...'],
      ['Ég er ekki viss...', 'I am not sure...'],
      ['Vonandi geri ég ekki mistök...', 'I hope I do not make a mistake...'],
      ['*horfir á borðið af athygli*', '*stares carefully at the board*'],
      ['Ó... þetta er erfitt!', 'Oh... this is hard!'],
    ],
    lostPiece: [
      ['Æ... kallinn minn... 🥺', 'Aww... my little piece... 🥺'],
      ['Ó nei, hann var svo duglegur!', 'Oh no, he was so brave!'],
      ['Þú varst fljótur að sjá þetta...', 'You were quick to see that...'],
    ],
    lostBig: [
      ['BUHUHU! Stóri kallinn minn! 😭', 'BOO HOO! My big piece! 😭'],
      ['Ég... ég held ég fari að gráta... 🥺', 'I... I think I am going to cry... 🥺'],
    ],
    gotPiece: [
      ['Úbbs, ég náði einum... fyrirgefðu!', 'Oops, I got one... sorry!'],
      ['Ó! Ég tók kall! Sorrí! 😳', 'Oh! I took a piece! Sorry! 😳'],
      ['Vá, það tókst! 😊', 'Wow, that worked! 😊'],
    ],
    botCheck: [
      ['Æ... skák... fyrirgefðu!', 'Um... check... sorry!'],
      ['Skák! *felur sig*', 'Check! *hides*'],
    ],
    playerCheck: [
      ['Vá! Skák! Ég þarf að flýja!', 'Whoa! Check! I need to run!'],
      ['Ó, ó, skák! 😳', 'Oh, oh, check! 😳'],
    ],
    botWin: [
      ['Ó... ég mátaði þig? Fyrirgefðu! Vel teflt! 😳', 'Oh... I checkmated you? Sorry! Well played! 😳'],
    ],
    botLose: [
      ['Þú vannst! Þú ert svo góður! 🥰', 'You won! You are so good! 🥰'],
      ['Vel gert! Má ég tefla aftur við þig?', 'Well done! May I play you again?'],
    ],
  },
};

/** Extra lines every bot can say, so they do not always sound the same */
const COMMON: Partial<Record<BotEvent, Line[]>> = {
  idle: [
    ['Hmm...', 'Hmm...'],
    ['Skemmtileg skák!', 'Fun game!'],
    ['Þú teflir vel!', 'You play well!'],
    ['Ég þarf að vanda mig núna...', 'I need to be careful now...'],
  ],
  lostPiece: [
    ['Jæja, þú tókst kall.', 'Well, you took a piece.'],
    ['Hmm, það sá ég ekki.', 'Hmm, I did not see that.'],
  ],
  gotPiece: [
    ['Ég tók kall!', 'I took a piece!'],
    ['Ha! Ég náði honum!', 'Ha! I got him!'],
  ],
};

export const BOT_MOODS: Record<BotEvent, string | null> = {
  start: null,
  idle: null,
  lostPiece: '😠',
  lostBig: '🤬',
  gotPiece: '😏',
  botCheck: '😈',
  playerCheck: '😳',
  botWin: '🥳',
  botLose: '😭',
};

const lastSaid = new Map<BotEvent, string>();

export function getBotReaction(event: BotEvent, temperament: BotTemperament, lang: 'is' | 'en'): string {
  const own = LINES[temperament][event];
  const common = COMMON[event] ?? [];
  const pool = common.length > 0 && Math.random() < 0.25 ? common : own;

  const index = lang === 'en' ? 1 : 0;
  const previous = lastSaid.get(event);
  const fresh = pool.filter((line) => line[index] !== previous);
  const options = fresh.length > 0 ? fresh : pool;
  const text = options[Math.floor(Math.random() * options.length)][index];
  lastSaid.set(event, text);
  return text;
}
