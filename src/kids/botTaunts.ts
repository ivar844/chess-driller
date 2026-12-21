import { BOT_CHARACTER_LINES } from './botCharacterLines';
import type { BotTemperament, KidsBotProfile } from './kidsBots';

export type BotEvent =
  | 'start'
  | 'idle'
  | 'lostPiece'
  | 'lostQueen'
  | 'lostRook'
  | 'gotPiece'
  | 'gotBig'
  | 'botCheck'
  | 'playerCheck'
  | 'botWin'
  | 'botLose';

export type DialogueLine = [string, string];

const LINES: Record<BotTemperament, Record<BotEvent, DialogueLine[]>> = {
  cheerful: {
    start: [
      ['Halló! Gaman að tefla við þig! 😄', 'Hi! So fun to play with you! 😄'],
      ['Halló, {name}! Ég hlakka svo til að tefla við þig! 😄', 'Hi, {name}! I am so excited to play with you! 😄'],
      ['Ég er tilbúinn! Gangi þér vel, {name}!', 'I am ready! Good luck, {name}!'],
      ['Jibbí, skák! Ég elska skák!', 'Yay, chess! I love chess!'],
      ['Góðan daginn, {name}! Eigum við að byrja?', 'Good day, {name}! Shall we start?'],
      ['Vei! Uppáhaldsandstæðingurinn minn, {name}, er mættur! 🎉', 'Yay! My favourite opponent, {name}, is here! 🎉'],
      ['Skákborðið er klárt — skemmtum okkur vel! 😊', 'The board is set — let us have fun! 😊'],
    ],
    idle: [
      ['Hmm, hvert á ég að fara... 🤔', 'Hmm, where should I go... 🤔'],
      ['La la la, flottur leikur!', 'La la la, nice game!'],
      ['Þetta er svo skemmtilegt, {name}!', 'This is so much fun, {name}!'],
      ['Ég held ég fari hingað...', 'I think I will go here...'],
      ['Ooo, spennandi staða!', 'Ooo, exciting position!'],
      ['Ég brosi alltaf þegar ég tefli 😊', 'I always smile when I play 😊'],
      ['Vá hvað þú hugsar vel, {name}!', 'Wow, you think so well, {name}!'],
      ['Hvað ætli þú leikir næst, {name}? 👀', 'I wonder what you will play next, {name}? 👀'],
      ['Mennirnir mínir elska að dansa um borðið! 💃', 'My pieces love dancing around the board! 💃'],
      ['Þetta er besta skákin mín í dag!', 'This is my favourite game today!'],
      ['Úúú, mér fannst þetta snjallt hjá mér — vonandi! 😄', 'Ooo, I think that was clever — I hope! 😄'],
      ['Áfram {name}! Sýndu mér flotta leiki! ⭐', 'Go {name}! Show me cool moves! ⭐'],
      ['Ég er að reyna að muna allar skákreglurnar! 😅', 'I am trying to remember all the chess rules! 😅'],
      ['Skák gerir mann svo glaðan! 😄', 'Chess makes me so happy! 😄'],
    ],
    lostPiece: [
      ['Ó! Þú tókst kallinn minn! 😮', 'Oh! You took my guy! 😮'],
      ['Hey, {name}, þetta var vinur minn!', 'Hey, {name}, that was my friend!'],
      ['Æi, bless bless kall...', 'Aww, bye bye little guy...'],
      ['Vel gert, {name}! En ég næ einum til baka!', 'Well done, {name}! But I will get one back!'],
      ['Úbbs! Ég gleymdi alveg að verja hann! 😅', 'Oops! I totally forgot to guard him! 😅'],
      ['Glæsilega séð hjá þér, {name}! 👏', 'Great eye, {name}! 👏'],
      ['Ó nei, þú sást hann strax! 😮', 'Oh no, you spotted him right away! 😮'],
    ],
    lostQueen: [
      ['ÆI NEI!! Ekki drottninguna mína, {name}!! 😭👑', 'OH NO!! Not my Queen, {name}!! 😭👑'],
      ['VÁ!! Drottningin mín fór!! Þvílíkur leikur hjá þér, {name}! 😮👑', 'WHOA!! My Queen is gone!! What a move, {name}! 😮👑'],
      ['Úff! Drottningin var sterkasti kallinn minn! 😭', 'Ouch! My Queen was my strongest piece! 😭'],
      ['Bless bless, drottning... vel gert, {name}! 👑😢', 'Bye bye, Queen... well done, {name}! 👑😢'],
      ['Ó nei, 9 stig í vaskinn!! Ég þarf að berjast með restinni! 😅👑', 'Oh no, 9 points down!! I have to fight with the rest! 😅👑'],
    ],
    lostRook: [
      ['ÆI NEI! Ekki hrókinn minn, {name}!! 🏰😭', 'OH NO! Not my Rook, {name}!! 🏰😭'],
      ['Búmm! Turninn minn féll! Flott sókn hjá þér, {name}! 🏰😮', 'Boom! My tower fell! Great attack, {name}! 🏰😮'],
      ['Úff! Hrókurinn minn var uppáhaldskallinn minn! 🏰😢', 'Ouch! My Rook was my favourite piece! 🏰😢'],
      ['Vá, þú náðir hróknum! 5 stig fyrir þig, {name}! 👏🏰', 'Wow, you got my Rook! 5 points for you, {name}! 👏🏰'],
      ['Bless bless hrókur — ég verð að passa hinn betur! 🏰😅', 'Bye bye Rook — I must guard the other one better! 🏰😅'],
    ],
    gotPiece: [
      ['Nammi namm! Ég tók kall! 😋', 'Yum yum! I took a piece! 😋'],
      ['Hí hí, ég náði einum, {name}!', 'Hee hee, I got one, {name}!'],
      ['Takk fyrir kallinn! 😄', 'Thanks for the piece! 😄'],
      ['Jibbí, ég fékk gjöf!', 'Yay, I got a present!'],
      ['Úúú, ókeypis matur á borðinu! 🍕', 'Ooo, free food on the board! 🍕'],
      ['Ég sá hann, {name}! Hí hí! 😄', 'I spotted him, {name}! Hee hee! 😄'],
    ],
    gotBig: [
      ['VÁ!! Ég náði stórum kalli, {name}!! Jibbí! 🎉😋', 'WHOA!! I caught a big piece, {name}!! Yay! 🎉😋'],
      ['Hí hí! Stór gjöf fyrir mig — passaðu hina, {name}! 😄', 'Hee hee! A big gift for me — guard the others, {name}! 😄'],
      ['Jibbí!! Þetta hjálpar mér mikið! 🥳', 'Yay!! That helps me a lot! 🥳'],
    ],
    botCheck: [
      ['Skák, {name}! Passaðu kónginn! 👀', 'Check, {name}! Watch your King! 👀'],
      ['Skák skák skák!', 'Check check check!'],
      ['Bú! Skák!', 'Boo! Check!'],
      ['Hæ kóngur! Ég sé þig — SKÁK! 😄', 'Hi King! I see you — CHECK! 😄'],
      ['Passaðu þig, {name}, kóngurinn þarf að flýja! 👀', 'Watch out, {name}, your King needs to run! 👀'],
    ],
    playerCheck: [
      ['Úff, skák, {name}! Ég verð að flýja!', 'Whoa, check, {name}! I have to run!'],
      ['Skák? Vel gert, {name}!', 'Check? Well done, {name}!'],
      ['Hjálp! Kóngurinn minn!', 'Help! My King!'],
      ['Ó nei, skák! Hvar er öruggur reitur?! 😳', 'Oh no, check! Where is a safe square?! 😳'],
      ['Flott skák, {name}! Kóngurinn minn hleypur! 🏃', 'Nice check, {name}! My King is running! 🏃'],
    ],
    botWin: [
      ['Mát! Góð skák hjá þér, {name}, tefldu aftur! 😊', 'Checkmate! Good game, {name}, play again! 😊'],
      ['Mát! Þú stóðst þig frábærlega, {name}, við gerum þetta aftur!', 'Checkmate! You did great, {name}, let us play again!'],
      ['Skákmát! Takk fyrir skemmtilega skák, {name}! 🎉', 'Checkmate! Thanks for a fun game, {name}! 🎉'],
    ],
    botLose: [
      ['Þú vannst, {name}! Þú ert snillingur! 🎉', 'You won, {name}! You are a genius! 🎉'],
      ['Húrra fyrir þér, {name}! Vel teflt! 🏆', 'Hooray for you, {name}! Well played! 🏆'],
      ['Vá, {name}, þvílíkt mát! Þú átt sigurinn skilið! 🌟', 'Wow, {name}, what a checkmate! You earned that win! 🌟'],
    ],
  },

  grumpy: {
    start: [
      ['Humph. Jæja, {name}, þá byrjum við.', 'Humph. Well, {name}, let us begin.'],
      ['Þú vinnur mig ekki svo auðveldlega, {name}!', 'You will not beat me that easily, {name}!'],
      ['Ég var að fara að fá mér kríu...', 'I was about to take a nap...'],
      ['Gerðu þitt besta. Það dugar ekki.', 'Do your best. It will not be enough.'],
      ['Jæja, {name}, sýndu mér hvað þú getur þá. 😤', 'Alright, {name}, show me what you have got then. 😤'],
      ['Grrr... ein skák, og svo fer ég aftur að sofa.', 'Grrr... one game, then I am going back to sleep.'],
    ],
    idle: [
      ['Ég er að hugsa, ekki trufla!', 'I am thinking, do not disturb!'],
      ['Hmpf...', 'Hmph...'],
      ['Þetta verður ekki auðvelt fyrir þig, {name}.', 'This will not be easy for you, {name}.'],
      ['Þú ert of lengi að hugsa, {name}.', 'You are taking too long, {name}.'],
      ['Mér líkar ekki þessi staða...', 'I do not like this position...'],
      ['Grrr, hvar setti ég riddarann...', 'Grrr, where did I put my knight...'],
      ['Ekki halda að ég sé að tapa, {name}!', 'Do not think I am losing, {name}!'],
      ['*muldrar í barminn* Þetta var fínn leikur hjá mér.', '*grumbles quietly* That was a decent move by me.'],
      ['Þú teflir pirrandi vel í dag, {name}!', 'You are playing annoyingly well today, {name}!'],
      ['Ég er ekki í skapi fyrir gildrur!', 'I am not in the mood for traps!'],
      ['Humph! Svona á að færa skákmann!', 'Hmph! That is how you move a piece!'],
      ['Hættu að horfa á kónginn minn, {name}! 😠', 'Stop staring at my King, {name}! 😠'],
      ['Ég átti að vera í friði... en ókei, þetta er pínu gaman.', 'I wanted peace and quiet... okay, this is a tiny bit fun.'],
    ],
    lostPiece: [
      ['HEY! Þetta var minn kall, {name}! 😠', 'HEY! That was MY piece, {name}! 😠'],
      ['Skilaðu honum strax! 😤', 'Give him back right now! 😤'],
      ['Þú ert að svindla, {name}! ...eða hvað? 😠', 'You are cheating, {name}! ...or are you? 😠'],
      ['Þetta er ekki sanngjarnt!', 'This is not fair!'],
      ['Ég man þetta, {name}! Ég gleymi engu!', 'I will remember this, {name}! I forget nothing!'],
      ['Grrr! Hann rann úr höndunum á mér! 😤', 'Grrr! He slipped out of my hands! 😤'],
      ['Hver leyfði þér að taka hann?! 😠', 'Who let you take him?! 😠'],
    ],
    lostQueen: [
      ['NEEEI!! DROTTNINGIN MÍN!! Hver leyfði þér það, {name}?! 😡👑', 'NOOO!! MY QUEEN!! Who said you could do that, {name}?! 😡👑'],
      ['Þetta var ÓSANNGJARNT, {name}!! Drottningin mín! 🤬👑', 'That was UNFAIR, {name}!! My Queen! 🤬👑'],
      ['GRRRR!! Þú tókst drottninguna mína!! Nú verð ég virkilega reiður! 😡', 'GRRRR!! You took my Queen!! Now I am really angry! 😡'],
      ['SKILAÐU DROTTNINGUNNI MINNI STRAX, {name}!! 😠👑', 'GIVE MY QUEEN BACK RIGHT NOW, {name}!! 😠👑'],
      ['ÞÚ ERT ÓVINUR MINN NÚNA, {name}!! Ekki drottninguna!! 😡', 'YOU ARE MY ENEMY NOW, {name}!! Not the Queen!! 😡'],
    ],
    lostRook: [
      ['HEY!! HRÓKURINN MINN, {name}!! 😡🏰', 'HEY!! MY ROOK, {name}!! 😡🏰'],
      ['Grrr! Ekki hrókinn minn! Hann var svo þungur og góður! 😤🏰', 'Grrr! Not my Rook! He was so solid and strong! 😤🏰'],
      ['Þú stalst heilum hrók, {name}!! Þetta borgarðu fyrir! 😠🏰', 'You stole a whole Rook, {name}!! You will pay for this! 😠🏰'],
      ['NEEEI, hrókurinn minn fór!! 🤬🏰', 'NOOO, my Rook is gone!! 🤬🏰'],
    ],
    gotPiece: [
      ['Hah! Mitt! 😏', 'Ha! Mine! 😏'],
      ['Þú áttir að passa hann betur, {name}!', 'You should have guarded him better, {name}!'],
      ['Takk, ég þurfti einmitt kall.', 'Thanks, I just needed a piece.'],
      ['Svona fer fyrir óvörðum köllum, {name}!', 'That is what happens to unguarded pieces, {name}!'],
      ['Humph! Of auðvelt! 😏', 'Hmph! Too easy! 😏'],
    ],
    gotBig: [
      ['HAHA! Stór kall í vasann minn, {name}! 😈', 'HAHA! A big piece in my pocket, {name}! 😈'],
      ['Þú hefðir átt að passa þennan betur, {name}! Hah! 😏', 'You should have watched that one better, {name}! Ha! 😏'],
      ['Já takk! Stór vinningur fyrir mig! 😎', 'Yes please! Big win for me! 😎'],
    ],
    botCheck: [
      ['SKÁK, {name}! Hlauptu, kóngur! 😈', 'CHECK, {name}! Run, King! 😈'],
      ['Skák! Nú ertu í vandræðum, {name}!', 'Check! Now you are in trouble, {name}!'],
      ['Humph! Skák! Hvert ætlarðu núna? 😈', 'Hmph! Check! Where will you go now? 😈'],
    ],
    playerCheck: [
      ['Skák?! Þú ert ósvífinn, {name}! 😠', 'Check?! How dare you, {name}! 😠'],
      ['Skák... þvílíkur dónaskapur.', 'Check... how rude.'],
      ['Grrr! Hættu að skáka kónginum mínum, {name}! 😤', 'Grrr! Stop checking my King, {name}! 😤'],
    ],
    botWin: [
      ['MÁT! Ég sagði að þú myndir ekki vinna, {name}! 😎', 'CHECKMATE! I told you would not win, {name}! 😎'],
      ['Mát. Æfðu þig meira, {name}! 😤', 'Checkmate. Practise more, {name}! 😤'],
      ['Humph! Mát. Nú fer ég að fá mér kríu! 😴', 'Hmph! Checkmate. Now I am taking my nap! 😴'],
    ],
    botLose: [
      ['Grrr... þú vannst, {name}. Í þetta sinn! 😤', 'Grrr... you won, {name}. This time! 😤'],
      ['Humph. Ókei, {name}. Þú ert ekki alslæmur.', 'Humph. Okay, {name}. You are not so bad.'],
      ['Grrr! Næst vinn ég þig, {name} — bíddu bara! 😠', 'Grrr! Next time I will beat you, {name} — just wait! 😠'],
    ],
  },

  dramatic: {
    start: [
      ['Í dag verður söguleg skák, {name}! ⚔️', 'Today will be a legendary game, {name}! ⚔️'],
      ['Ég er óstöðvandi! Hahaha!', 'I am unstoppable! Hahaha!'],
      ['Ljósin kvikna... tjaldið er dregið frá, {name}!', 'The lights come on... the curtain rises, {name}!'],
      ['Þetta verður eitthvað sem sögubækur muna!', 'This will be remembered in the history books!'],
      ['Heyrirðu lúðrana, {name}?! Orrustan er hafin!! 🎺⚔️', 'Do you hear the trumpets, {name}?! The battle begins!! 🎺⚔️'],
      ['Megi sterkasti skákmaðurinn sigra, {name}!! 🎭', 'May the strongest chess player prevail, {name}!! 🎭'],
    ],
    idle: [
      ['Ó, hve spennandi staða, {name}! 🎭', 'Oh, what a thrilling position, {name}! 🎭'],
      ['Örlögin ráðast á þessu borði!', 'Destiny is decided on this board!'],
      ['Þetta er mín stund!', 'This is my moment!'],
      ['Hjartað slær hraðar og hraðar!', 'My heart beats faster and faster!'],
      ['Heyrirðu trommurnar, {name}? Bomm bomm bomm!', 'Can you hear the drums, {name}? Boom boom boom!'],
      ['Hvílík stund í skáksögunni!', 'What a moment in chess history!'],
      ['Skýin hrannast upp yfir borðinu... ⚡', 'Storm clouds gather above the board... ⚡'],
      ['Spennan er óbærileg, {name}!! 🎭', 'The suspense is unbearable, {name}!! 🎭'],
      ['Hver einasti reitur skiptir sköpum!', 'Every single square is a matter of destiny!'],
      ['Ég skynja stórt ævintýri í næsta leik! ✨', 'I sense grand drama on the next move! ✨'],
      ['Áhorfendur halda niðri í sér andanum, {name}!', 'The crowd is holding its breath, {name}!'],
      ['Þrumur og eldingar — hér kemur leikurinn minn!! ⚡', 'Thunder and lightning — here comes my move!! ⚡'],
    ],
    lostPiece: [
      ['AAAH! Hann er fallinn! 😱', 'AAAH! He has fallen! 😱'],
      ['Hvílíkur harmleikur, {name}! Þú munt gjalda fyrir þetta!', 'What a tragedy, {name}! You will pay for this!'],
      ['Ó, grimmu örlög! 😭', 'Oh, cruel fate! 😭'],
      ['Hann barðist hetjulega... bless, vinur!', 'He fought heroically... farewell, friend!'],
      ['Þvílíkt högg, {name}!! En sagan er ekki búin! 🎭', 'What a blow, {name}!! Yet the tale is not over! 🎭'],
    ],
    lostQueen: [
      ['NEEEEI!!! DROTTNINGIN MÍN!! HEIMURINN HRYNUR, {name}!! 😭👑', 'NOOOO!!! MY QUEEN!! THE WORLD IS CRUMBLING, {name}!! 😭👑'],
      ['DROTTNINGIN ER FALLIN!! ÞETTA ER VERSTI DAGUR LÍFS MÍNS!! 😭👑', 'THE QUEEN HAS FALLEN!! THIS IS THE WORST DAY OF MY LIFE!! 😭👑'],
      ['Ó GRIMMU ÖRLÖG, {name}!! Ekki drottninguna mína!! 🤬👑', 'OH CRUEL FATE, {name}!! Not my Queen!! 🤬👑'],
      ['Hvílíkur skákharmleikur!! Drottningin kvaddi borðið!! 🎭😭', 'What a chess tragedy!! The Queen has left the stage!! 🎭😭'],
    ],
    lostRook: [
      ['TURNINN HRYNUR!! HRÓKURINN MINN ER FALLINN, {name}!! 🏰😱', 'THE TOWER FALLS!! MY ROOK IS GONE, {name}!! 🏰😱'],
      ['NEEEI!! Hrókurinn minn!! Kastali minn skelfur!! 🏰😭', 'NOOO!! My Rook!! My fortress trembles!! 🏰😭'],
      ['Þú skalt sjá eftir að hafa fellt hrókinn minn, {name}!! 🤬🏰', 'You shall regret toppling my Rook, {name}!! 🤬🏰'],
      ['BÚMM!! Hvílík sprenging þegar hrókurinn féll!! 🏰🎭', 'BOOM!! What an explosion when my Rook fell!! 🏰🎭'],
    ],
    gotPiece: [
      ['Sigur! Sætur sigur! 😈', 'Victory! Sweet victory! 😈'],
      ['Hahaha! Enn einn fallinn, {name}!', 'Hahaha! Another one falls, {name}!'],
      ['Beygðu þig fyrir meistaranum!', 'Bow before the master!'],
      ['Ó, hvað ég er snjall!', 'Oh, how clever I am!'],
      ['Þrumuhögg á borðinu!! ⚡😈', 'A thunderbolt strikes the board!! ⚡😈'],
    ],
    gotBig: [
      ['HAHAHA!! RISASTÓR SIGUR Á BORÐINU, {name}!! 😈👑', 'HAHAHA!! A TITANIC CAPTURE ON THE BOARD, {name}!! 😈👑'],
      ['Ó, HVÍLÍKT HÖGG!! Stór kall fallinn!! 🔥🎭', 'OH, WHAT A STRIKE!! A mighty piece has fallen!! 🔥🎭'],
    ],
    botCheck: [
      ['SKÁK, {name}! Nú er úti um þig! 🔥', 'CHECK, {name}! Now you are doomed! 🔥'],
      ['SKÁÁÁK! Dum dum dum!', 'CHEEECK! Dun dun dun!'],
      ['ELDING Á KÓNGINN — SKÁK!! ⚡👑', 'LIGHTNING ON THE KING — CHECK!! ⚡👑'],
    ],
    playerCheck: [
      ['Skák!? Hvernig dirfist þú, {name}!? 😳', 'Check!? How dare you, {name}!? 😳'],
      ['Skák?! Þetta er svik og prettir!', 'Check?! This is treachery!'],
      ['Hvílík ósvífni, {name} — kóngurinn minn víkur! 😱', 'Such boldness, {name} — my King retreats! 😱'],
    ],
    botWin: [
      ['MÁT, {name}! Þetta var óumflýjanlegt! 👑', 'CHECKMATE, {name}! It was inevitable! 👑'],
      ['Mát! Hneigið ykkur, áhorfendur! 🎭', 'Checkmate! Take a bow, audience! 🎭'],
      ['Tjaldið fellur — MÁT! Takk fyrir sýninguna, {name}! 🎭👑', 'The curtain falls — CHECKMATE! Thanks for the show, {name}! 🎭👑'],
    ],
    botLose: [
      ['Ég er sigraður, {name}... en ég kem aftur! 😭', 'I am defeated, {name}... but I shall return! 😭'],
      ['Þetta er endirinn... farðu vel með sigurinn, {name}!', 'This is the end... wear your victory well, {name}!'],
      ['Sögubækurnar munu segja frá sigri þínum, {name}!! 🏆🎭', 'History books shall tell of your triumph, {name}!! 🏆🎭'],
    ],
  },

  cocky: {
    start: [
      ['Ertu viss um að þú viljir tefla við mig, {name}? 😎', 'Are you sure you want to play me, {name}? 😎'],
      ['Þetta verður létt!', 'This is going to be easy!'],
      ['Ég hef aldrei tapað. Í dag... heldur ekki.', 'I have never lost. Today... will not be different.'],
      ['Ég skal gefa þér forskot, {name}. Nei, djók.', 'I will give you a head start, {name}. Just kidding.'],
      ['Settu á þig sólgleraugun, {name} — ég skín svo skært! 😎', 'Put on your sunglasses, {name} — I shine too bright! 😎'],
      ['Jæja, {name}, reyndu að halda í við meistara! 😎', 'Alright, {name}, try keeping up with a champion! 😎'],
    ],
    idle: [
      ['Þetta er leikur fyrir meistara!', 'This is a game for champions!'],
      ['Ég gæti gert þetta með bundið fyrir augun, {name}.', 'I could do this blindfolded, {name}.'],
      ['Ég þarf varla að hugsa um þetta.', 'I barely even need to think about this.'],
      ['Ég er bara að hita upp, {name}.', 'I am just warming up, {name}.'],
      ['Ertu byrjaður að svitna, {name}? 😏', 'Are you starting to sweat, {name}? 😏'],
      ['*skoðar neglurnar* Jæja, þinn leikur!', '*checks nails* Well, your move!'],
      ['Sástu hvað þetta var töff leikur hjá mér? 😎', 'Did you see how cool my move was? 😎'],
      ['Ég á heila hillu af bikurum heima! 🏆', 'I have a whole shelf of trophies at home! 🏆'],
      ['Ekki slæmt, {name}... en ég er samt betri! 😏', 'Not bad, {name}... still, I am better! 😏'],
      ['Þetta borð er of lítið fyrir snilldina mína! 😎', 'This board is too small for my genius! 😎'],
      ['Hraður leikur, hreinn stíll!', 'Fast move, pure style!'],
      ['Haltu áfram, {name}, þetta er fín upphitun fyrir mig!', 'Keep going, {name}, this is a nice warm-up for me!'],
    ],
    lostPiece: [
      ['Pff, ég átti nóg af köllum!', 'Pfft, I have plenty of pieces!'],
      ['Ókei, {name}, þú varst heppinn núna.', 'Okay, {name}, you got lucky this time.'],
      ['Ég gaf þér hann viljandi! 😏', 'I gave him to you on purpose! 😏'],
      ['Hmm. Það var ekki í áætluninni, {name}.', 'Hmm. That was not part of the plan, {name}.'],
      ['Bara smá fórn — bíddu og sjáðu! 😎', 'Just a tiny sacrifice — wait and see! 😎'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Þetta var... hluti af plani, {name}. Held ég. 😳👑', 'WHAT?! My Queen?! This was... part of the plan, {name}. I think. 😳👑'],
      ['Ókei, ókei, {name} — þú tókst drottninguna, nú tek ég þig alvarlega! 😠👑', 'Okay, okay, {name} — you took my Queen, now I take you seriously! 😠👑'],
      ['Sólgleraugun mín duttu af!! Ekki drottninguna mína!! 😎💥👑', 'My sunglasses just fell off!! Not my Queen!! 😎💥👑'],
      ['Úff... jæja, {name}, ég vinn þig bara án drottningar! ...vonandi. 😳', 'Oof... well, {name}, I will just beat you without a Queen! ...I hope. 😳'],
    ],
    lostRook: [
      ['Hrókurinn minn?! Ókei, {name}, það var ágætlega séð! 😳🏰', 'My Rook?! Okay, {name}, that was nicely spotted! 😳🏰'],
      ['Pff, hver þarf tvo hróka hvort eð er?! ...ég þarf hann! 😠🏰', 'Pfft, who needs two Rooks anyway?! ...I do! 😠🏰'],
      ['Þú átt eftir að sjá eftir þessum hrók, {name}! 😏🏰', 'You are going to regret taking that Rook, {name}! 😏🏰'],
    ],
    gotPiece: [
      ['Sagði ég ekki, {name}? Of létt! 😎', 'Told you, {name}? Too easy! 😎'],
      ['Takk fyrir gjöfina, {name}! 🎁', 'Thanks for the gift, {name}! 🎁'],
      ['Annar kall í safnið!', 'Another piece for the collection!'],
      ['Búmm! Meistaratak! 😎', 'Boom! Champion move! 😎'],
    ],
    gotBig: [
      ['BOOM!! Stór kall í bikarsafnið mitt, {name}! 😎🏆', 'BOOM!! A big piece for my trophy case, {name}! 😎🏆'],
      ['Takk fyrir stóru gjöfina, {name}! Of létt! 😎🎁', 'Thanks for the giant gift, {name}! Too easy! 😎🎁'],
    ],
    botCheck: [
      ['Skák, {name}. Auðvitað.', 'Check, {name}. Of course.'],
      ['Skák! Sástu þetta ekki koma, {name}?', 'Check! Did you not see that coming, {name}?'],
      ['Skák í stíl! 😎', 'Check in style! 😎'],
    ],
    playerCheck: [
      ['Skák? Heppni, {name}. 😤', 'Check? Luck, {name}. 😤'],
      ['Ókei, {name}, þetta var ágætt hjá þér.', 'Okay, {name}, that was decent.'],
      ['Pff, ég stíg bara til hliðar! 😎', 'Pfft, I will just step aside! 😎'],
    ],
    botWin: [
      ['Mát, {name}! Eins og ég sagði — létt! 😎', 'Checkmate, {name}! Like I said — easy! 😎'],
      ['Mát. Komdu aftur þegar þú ert klár í meira, {name}! 😏', 'Checkmate. Come back when you want another round, {name}! 😏'],
    ],
    botLose: [
      ['Hvað?! Ég tapaði fyrir þér, {name}?! Endurleikur! 😳', 'What?! I lost to you, {name}?! Rematch! 😳'],
      ['Jæja, {name}, þú ert víst alvöru andstæðingur. 👏', 'Well, {name}, I guess you are a real opponent. 👏'],
      ['Ókei, {name} — þú mátt fá gullmedalíuna í dag! 🏆😳', 'Okay, {name} — you can have the gold medal today! 🏆😳'],
    ],
  },

  shy: {
    start: [
      ['Æ, hæ, {name}... má ég tefla við þig?', 'Um, hi, {name}... may I play with you?'],
      ['Ég er pínu stressaður... en gaman!', 'I am a little nervous... but fun!'],
      ['Vertu góður við mig, {name}, ókei?', 'Be nice to me, {name}, okay?'],
      ['Ég skal reyna mitt besta...', 'I will try my best...'],
      ['Hæ {name}! *veifar feimnislega* Eigum við að byrja? 👋', 'Hi {name}! *waves shyly* Shall we start? 👋'],
    ],
    idle: [
      ['Hmm... eða kannski hér...', 'Hmm... or maybe here...'],
      ['Ég er ekki viss, {name}...', 'I am not sure, {name}...'],
      ['Vonandi geri ég ekki mistök...', 'I hope I do not make a mistake...'],
      ['*horfir á borðið af athygli*', '*stares carefully at the board*'],
      ['Ó... þetta er erfitt, {name}!', 'Oh... this is hard, {name}!'],
      ['Þú teflir svo rosalega vel, {name}! 😳', 'You play so really well, {name}! 😳'],
      ['Ég vona að þessi reitur sé öruggur... 🥺', 'I hope this square is safe... 🥺'],
      ['*telur reitina í hljóði* Einn, tveir, þrír...', '*counts squares quietly* One, two, three...'],
      ['Mér finnst ótrúlega gaman að tefla við þig, {name}! 😊', 'I really like playing chess with you, {name}! 😊'],
      ['Úff, hvað á ég að gera núna... 🤔', 'Oof, what should I do now... 🤔'],
      ['*kíkir varlega yfir borðið* Ókei, ég prófa þetta!', '*peeks carefully over the board* Okay, I will try this!'],
    ],
    lostPiece: [
      ['Æ... kallinn minn... 🥺', 'Aww... my little piece... 🥺'],
      ['Ó nei, hann var svo duglegur!', 'Oh no, he was so brave!'],
      ['Þú sást þetta strax, {name}...', 'You were quick to spot that, {name}...'],
      ['Úbbs, ég gleymdi alveg að passa hann! 😳', 'Oops, I forgot to protect him! 😳'],
    ],
    lostQueen: [
      ['BUHUHU!! Drottningin mín, {name}!! 😭👑', 'BOO HOO!! My Queen, {name}!! 😭👑'],
      ['Ég... ég held ég fari að gráta... drottningin mín fór... 🥺👑', 'I... I think I am going to cry... my Queen is gone... 🥺👑'],
      ['Æi nei, {name}!! Ekki drottninguna mína!! Hún passaði alla hina! 😭👑', 'Oh no, {name}!! Not my Queen!! She protected everyone else! 😭👑'],
    ],
    lostRook: [
      ['Ó nei, hrókurinn minn, {name}!! 🥺🏰', 'Oh no, my Rook, {name}!! 🥺🏰'],
      ['Æi... hrókurinn minn datt! Þú sérð allt, {name}! 😭🏰', 'Aww... my Rook fell! You see everything, {name}! 😭🏰'],
      ['Úff, ég missti heilan hrók... 🥺🏰', 'Oof, I lost a whole Rook... 🥺🏰'],
    ],
    gotPiece: [
      ['Úbbs, ég náði einum... fyrirgefðu, {name}!', 'Oops, I got one... sorry, {name}!'],
      ['Ó! Ég tók kall! Sorrí! 😳', 'Oh! I took a piece! Sorry! 😳'],
      ['Vá, það tókst! 😊', 'Wow, that worked! 😊'],
      ['Fyrirgefðu, {name}, hann stóð bara þarna! 😳', 'Sorry, {name}, he was just standing there! 😳'],
    ],
    gotBig: [
      ['Ó!! Ég náði stórum kalli! Fyrirgefðu svo mikið, {name}! 😳', 'OH!! I got a big piece! So sorry, {name}! 😳'],
      ['Vá, tókst mér þetta í alvöru?! Sorrí, {name}! 😊😳', 'Wow, did I really do that?! Sorry, {name}! 😊😳'],
    ],
    botCheck: [
      ['Æ... skák, {name}... fyrirgefðu!', 'Um... check, {name}... sorry!'],
      ['Skák! *felur sig*', 'Check! *hides*'],
      ['Afsakaðu, {name}, en ég held þetta sé skák! 😳', 'Excuse me, {name}, I think that is check! 😳'],
    ],
    playerCheck: [
      ['Vá! Skák, {name}! Ég þarf að flýja!', 'Whoa! Check, {name}! I need to run!'],
      ['Ó, ó, skák! 😳', 'Oh, oh, check! 😳'],
      ['Hjálp, kóngurinn minn er hræddur, {name}! 🥺', 'Help, my King is scared, {name}! 🥺'],
    ],
    botWin: [
      ['Ó... ég mátaði þig, {name}? Fyrirgefðu! Vel teflt! 😳', 'Oh... I checkmated you, {name}? Sorry! Well played! 😳'],
      ['Vá, vann ég í alvöru?! Takk fyrir skákina, {name}! 😊', 'Wow, did I really win?! Thanks for the game, {name}! 😊'],
    ],
    botLose: [
      ['Þú vannst, {name}! Þú ert ótrúlegur snillingur! 🥰', 'You won, {name}! You are an amazing genius! 🥰'],
      ['Vel gert, {name}! Má ég tefla aftur við þig?', 'Well done, {name}! May I play you again?'],
      ['Þú vannst mig alveg hreint, {name}! Til hamingju! 🎉🥰', 'You beat me fair and square, {name}! Congratulations! 🎉🥰'],
    ],
  },
};

/** Extra lines every bot can say, adding even more variety */
const COMMON: Partial<Record<BotEvent, DialogueLine[]>> = {
  idle: [
    ['Hmm, góð skák, {name}!', 'Hmm, great game, {name}!'],
    ['Skemmtileg skák!', 'Fun game!'],
    ['Þú teflir vel, {name}!', 'You play well, {name}!'],
    ['Ég þarf að vanda mig núna...', 'I need to be careful now...'],
    ['Úff, hvað þetta er spennandi!', 'Whoa, this is exciting!'],
    ['Hvert ferðu næst, {name}?', 'Where will you go next, {name}?'],
  ],
  lostPiece: [
    ['Jæja, þú tókst kall, {name}.', 'Well, you took a piece, {name}.'],
    ['Hmm, það sá ég ekki!', 'Hmm, I did not see that!'],
    ['Flott tekið, {name}!', 'Nice capture, {name}!'],
  ],
  lostQueen: [
    ['NEI!! Drottningin mín!! Flott hjá þér, {name}!! 👑😱', 'NO!! My Queen!! Great move, {name}!! 👑😱'],
    ['Úff!! 9 stig farin! Þú náðir drottningunni minni, {name}! 👑', 'Ouch!! 9 points gone! You got my Queen, {name}! 👑'],
  ],
  lostRook: [
    ['Úff!! Hrókurinn minn fór, {name}! 🏰😮', 'Ouch!! My Rook is gone, {name}! 🏰😮'],
    ['Vá, þú náðir heilum hrók, {name}! 🏰', 'Whoa, you captured a whole Rook, {name}! 🏰'],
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
  lostQueen: '😱',
  lostRook: '🤬',
  gotPiece: '😏',
  gotBig: '😈',
  botCheck: '😈',
  playerCheck: '😳',
  botWin: '🥳',
  botLose: '😭',
};

const MAX_RECENT_HISTORY = 14;
const recentSaid = new Map<string, string[]>();

function formatLine(raw: string, playerName?: string): string {
  const clean = playerName?.trim() ?? '';
  if (clean) return raw.split('{name}').join(clean);
  return raw
    .replace(/,\s*\{name\}/g, '')
    .replace(/\{name\},\s*/g, '')
    .replace(/\s*\{name\}/g, '')
    .replace(/\{name\}/g, '')
    .trim();
}

function eligible(lines: DialogueLine[], index: number, hasName: boolean): DialogueLine[] {
  if (hasName) return lines;
  const filtered = lines.filter((line) => !line[index].includes('{name}'));
  return filtered.length > 0 ? filtered : lines;
}

function pickFresh(pool: DialogueLine[], index: number, recent: string[]): string | null {
  if (pool.length === 0) return null;
  const fresh = pool.filter((line) => !recent.includes(line[index]));
  if (fresh.length === 0) return null;
  return fresh[Math.floor(Math.random() * fresh.length)][index];
}

export function getBotReaction(
  event: BotEvent,
  bot: Pick<KidsBotProfile, 'id' | 'temperament'>,
  lang: 'is' | 'en',
  playerName?: string,
): string {
  const index = lang === 'en' ? 1 : 0;
  const hasName = Boolean(playerName?.trim());
  const historyKey = `${bot.id}:${event}:${lang}`;
  const recent = recentSaid.get(historyKey) ?? [];

  const charLines = eligible(BOT_CHARACTER_LINES[bot.id]?.[event] ?? [], index, hasName);
  const tempLines = eligible(LINES[bot.temperament][event], index, hasName);
  const commonLines = eligible(COMMON[event] ?? [], index, hasName);

  // Prefer character-specific voice (~55%), temperament (~35%), common (~10%),
  // always falling back to whichever pool still has lines not recently spoken.
  const roll = Math.random();
  let orderedPools: DialogueLine[][];
  if (charLines.length > 0 && roll < 0.55) {
    orderedPools = [charLines, tempLines, commonLines];
  } else if (commonLines.length > 0 && roll > 0.9) {
    orderedPools = [commonLines, charLines, tempLines];
  } else {
    orderedPools = [tempLines, charLines, commonLines];
  }

  let chosen: string | null = null;
  for (const pool of orderedPools) {
    chosen = pickFresh(pool, index, recent);
    if (chosen) break;
  }

  if (!chosen) {
    const all = [...charLines, ...tempLines, ...commonLines];
    chosen = all[Math.floor(Math.random() * all.length)][index];
  }

  const nextRecent = [...recent, chosen].slice(-MAX_RECENT_HISTORY);
  recentSaid.set(historyKey, nextRecent);
  return formatLine(chosen, playerName);
}

const QUEEN_CAPTURE_FEEDBACK: DialogueLine[] = [
  ['VÁ, {name}!! Þú drapst drottninguna!! 👑💥', 'WHOA, {name}!! You captured the Queen!! 👑💥'],
  ['SNILLD, {name}!! Drottningin féll — risastór vinningur!! 👑🔥', 'BRILLIANT, {name}!! The Queen fell — massive win!! 👑🔥'],
  ['BÚMM, {name}!! 9 stig í vasann — þú tókst drottninguna!! 👑⭐', 'BOOM, {name}!! 9 points in the bag — you got the Queen!! 👑⭐'],
  ['GLÆSILEGT, {name}!! Engin drottning lengur hjá andstæðingnum!! 👑🎉', 'AWESOME, {name}!! No more Queen for your opponent!! 👑🎉'],
];

const ROOK_CAPTURE_FEEDBACK: DialogueLine[] = [
  ['FLOTT, {name}!! Þú tókst hrókinn!! 🏰💥', 'AWESOME, {name}!! You captured the Rook!! 🏰💥'],
  ['BÚMM, {name}!! Hrókurinn féll — 5 stór stig!! 🏰🔥', 'BOOM, {name}!! The Rook fell — 5 big points!! 🏰🔥'],
  ['VEL GERT, {name}!! Þú braust niður turninn!! 🏰⭐', 'WELL DONE, {name}!! You knocked down the tower!! 🏰⭐'],
  ['SNILLD, {name}!! Heill hrókur í pokann!! 🏰🎉', 'BRILLIANT, {name}!! A whole Rook in the bag!! 🏰🎉'],
];

export function getBigCaptureFeedback(piece: 'q' | 'r', lang: 'is' | 'en', playerName?: string): string {
  const pool = piece === 'q' ? QUEEN_CAPTURE_FEEDBACK : ROOK_CAPTURE_FEEDBACK;
  const index = lang === 'en' ? 1 : 0;
  const line = pool[Math.floor(Math.random() * pool.length)][index];
  const clean = playerName?.trim();
  if (clean) return line.split('{name}').join(clean);
  return line.replace(', {name}', '').replace('{name}, ', '');
}
