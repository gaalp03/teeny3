'use strict';
// Frissítések listája: NEM mondják el a karakterek; a „Frissítések” gombbal (főmenü, városi Menü) olvasható,
// az új bejegyzéseket ÚJ jelzés mutatja. v: melyik verzióban jelent meg.
(function (TT) {
  TT.NEWS_VERSION = 87;
  TT.NEWS = [
    { v: 87, who: 'beastboy', text: 'KÉTSZEMÉLYES MÓD egy telefonon! A főmenü 2 játékos gombja (vagy a városi Menü) indítja a Páros Partit: tiéd a bal fél, a haverodé a jobb. Tíz pörgős minijáték van benne: koppintóverseny, villámpárbaj, pizzaeső, forró bomba és társaik. Aki előbb gyűjt 3 vagy 5 csillagot, az nyer. Ha nincs kivel, a gép is beszáll ellened.' },
    { v: 87, who: 'cyborg', text: 'Simább játék: javítottunk egy hibát, ami miatt sok harc után egyre több memória fogyott, és belassulhatott a telefon. Az Aréna-szigeten a pályák közt is szebb a váltás.' },
    { v: 87, who: 'starfire', text: 'A Sugárhúzás harcmód igazodik hozzád: ha párszor veszítesz, könnyebb lesz visszanyomni a sugarat. A Kalózhajó második meccse is barátságosabb a kezdőknek.' },
    { v: 86, who: 'robin', text: 'ÖT ÚJ HARCI PÁLYA, az elejétől nyitva! A Titánok Tornya mellett, a hídon túl vár az Aréna-sziget: Kalózhajó, Cukorkaország, Dínó-dzsungel, Holdbázis és Neon Játékterem. Pályánként 3 meccs és egy főellenség, a végén figura a jutalom. Ha megnyerted, bármikor visszavághatnak!' },
    { v: 86, who: 'cyborg', text: 'A Végtelen Aréna, a Túlélő Torna és a Heti kihívás meccsei mostantól körönként más pályán zajlanak.' },
    { v: 86, who: 'raven', text: 'Javítva: a Kincses kirakó harcban elfogyhattak a lépések, és megállt a játék. Most ilyenkor új kövek hullanak.' },
    { v: 85, who: 'robin', text: 'HATALMAS FRISSÍTÉS! Az egész játék igazi 3D lett: a város, a Torony, a boltok, a minijátékok és minden harci pálya. Teljesen új a kinézet is, új gombokkal, a telefonod teljes képernyőjén.' },
    { v: 85, who: 'cyborg', text: 'Minden harc MÁS JÁTÉK! 13 új harcmód van: suhintós párbaj, pizzacsúzli, strandparti, kincses kirakó, varázsrajz, kódtörő, erőmérő, kurbliágyú, sugárhúzás, villámpárbaj, túlélő, hipnózis és a csuklyások keresője. Az elsőnél mindig megmutatjuk, mit kell csinálni, a nagy főellenfeleknél pedig figuránként változik a szabály. Ha inkább a régi kártyás harc kell: Beállítások → Harcok.' },
    { v: 85, who: 'raven', text: 'A Beállításokban állítható a Grafika. Ha akadna a telefonodon, vedd lejjebb. Az Auto magától is figyel rá.' },
    { v: 84, who: 'robin', text: 'Új pálya: a Rébusz Torony! A keleti parton álló toronyban sakkszerű, körökre osztott harc vár. Lépkedsz a táblán, a Rébusz főnököt pajzs védi, amíg mind a három kulcsmezőre rá nem léptél. Közben figyeld, melyik típus és ritkaság üt jobban kit. A térképen (M) most már a Tükörvilág portálja és a Rébusz Torony is meg van jelölve.' },
    { v: 83, who: 'raven', text: 'A Torony szigetén, a keleti parton megnyílt egy portál a Tükörvilágba. Ott másképp harcolsz: a felbukkanó jelekre kell koppintanod, pont amikor a kör rájuk ér. Három tükörkép vár, egyre gyorsabban. Nagyon nehéz. Aki végigviszi, megkapja a Tükör Raven figurát.' },
    { v: 82, who: 'cyborg', text: 'BOOYAH! 77 figura kapott FELTÖLTŐS támadást: 3 másodpercig tölt, de nagyon nagyot üt. Vigyázz, töltés közben nem tudsz blokkolni! Harcban felül látod, ki kit kontráz, és ha rákoppintasz, megnyílik a teljes ábra.' },
    { v: 81, who: 'bloodbrother', text: 'Kinyitottam az Akadémiámat… azoknak, akik legyőztek. Gyere be: a H.I.V.E. Vizsga 5 órája egyre nehezebb, és aki kitűnőre vizsgázik, megkapja a legendás Blood igazgató figurát. A Büntetőteremben pedig minden nap Kyd Wykkyd vár.' },
    { v: 80, who: 'raven', text: 'A mentéskód betöltése és exportálása új ablakot kapott: a gombok mindig látszanak, a hosszú kód pedig egy görgethető dobozban van. Beillesztés gombbal és fájlból is betölthető.' },
    { v: 79, who: 'starfire', text: 'A „Night Begins To Shine” most a harci zenék között is szerepel! A Beállítások → Harci zene gombbal beállíthatod, hogy harcban mindig ez szóljon. Ez dicsőséges!' },
    { v: 78, who: 'beastboy', text: 'Dude, végre nem ugyanaz a szám szól minden harcban! Minden harc elején másik TT2-s harci zene indul, és egymás után sosem ugyanaz. A Beállítások → Harci zene gombbal átkapcsolhatod egyetlen számra, vagy a saját zenédre.' },
    { v: 77, who: 'cyborg', text: 'BOOYAH! A Beállításokban a „Harci zene” gombbal kiválaszthatsz egy zenét a telefonodról, és minden harcban az szól. Bármikor visszaállíthatod az eredetire.' },
    { v: 76, who: 'robin', text: 'Új szabály: a ritkaság is számít! Gyakori > Legendás > Epikus > Ritka > Gyakori. Aki erős a másik ritkasága ellen, +15%-ot sebez, fordítva −10%-ot. Egy gyakori figura is megleckéztethet egy legendást!' },
    { v: 75, who: 'beastboy', text: 'Dude! Most már MINDEN figura igazi 3D játékfigura: Gorilla-énem, Nindzsa Robin, Mumbo, Kitten, Plasmus, Mr. Mint, sőt a városi srácok is. Nézd meg őket a Gyűjteményben!' },
    { v: 74, who: 'cyborg', text: 'Ha a Csatakupolából mész a Csapat gombra, a „Legjobb ellenük” gomb a következő ellenfeleidhez igazítja a csapatot: olyan figurákat választ, akik erősek ellenük, és nem gyengék velük szemben. Okos, mi?' },
    { v: 73, who: 'robin', text: 'Taktikai tipp: harcban a cserére váró figuráid portréján zöld nyíl jelzi, ha erős a mostani ellenfél ellen, piros, ha gyenge. Cserélj okosan!' },
    { v: 72, who: 'raven', text: 'Ha nem látod a következő célt, a képernyő szélén egy sárga nyíl mutatja, merre menj. Most már tényleg nem tévedhetsz el. Beast Boy, rólad beszélek.' },
    { v: 71, who: 'cyborg', text: 'Eltévedtél? A térképen (M) egy sárga csillag mutatja, hová kell menned a következő feladatért: a Csatakupolához, Mr. Mint trezorjához, vagy oda, ahol Red X és Trigon les rád. BOOYAH, GPS!' },
    { v: 70, who: 'robin', text: 'Nyomozói tipp: a Gyűjteményben egy még hiányzó figurára koppintva megtudod, hol szerezheted meg: melyik dobozban, melyik edzőnél, melyik kupán vagy eseményen, vagy hogy el van rejtve a városban.' },
    { v: 69, who: 'starfire', text: 'A Gyűjteményben a „Mutat” gombbal most már csak a hiányzó figurákat is megnézheted! A „Rend: Sorozat” mellett rögtön látod, melyik sorozatból kell még gyűjtened. Glorious!' },
    { v: 68, who: 'robin', text: 'Blokk-tipp: amíg nem csináltál 10 tökéletes blokkot (vagy Könnyű fokozaton játszol), a figurád fölött felvillan a MOST! felirat, és csippan egyet, amikor zöld a kör. Akkor nyomd a BLOKK-ot!' },
    { v: 67, who: 'cyborg', text: 'A kiskedvenced most már a Toronyba is bejön veled! Csak vigyázz, Silkie féltékeny, és Krypto folyton a kanapén akar aludni. BOOYAH!' },
    { v: 66, who: 'beastboy', text: 'A kiskedvenced most már a harcokra is elkísér! Ott ül a padunk előtt, és ha nyerünk, örömében körbe-körbe ugrál. Krypto, a pingvin… mindenki szurkol nekünk, dude!' },
    { v: 65, who: 'raven', text: 'Túl sokat beszélünk? A Beállításokban mostantól külön állíthatod a Szinkron (beszéd) hangerejét, a zenétől és a hangeffektektől függetlenül. Végre csend lehet. Kérlek, próbáld ki.' },
    { v: 64, who: 'starfire', text: 'Új kiskedvenc! Ha legyőzöd Lex Luthort, a Pingvin itt hagyja a cilinderes kis pingvinjét, és mostantól az is veled sétál. A Menüben a Kiskedvenc gombbal választhatsz közte és Krypto között. Ó, milyen aranyos!' },
    { v: 63, who: 'cyborg', text: 'Figyelem! A főellenfelek is rájöttek a pizza titkára. Ha erősebb vagy náluk (vagy Nehéz fokozaton játszol), egyszer megeszik a pizzájukat, amikor bajban vannak. Szóval tartsd meg a szuperedet a végére!' },
    { v: 62, who: 'raven', text: 'Krypto szaglászik. Ha sokat sétálsz vele a városban, néha kiás pár érmét, és büszkén megugatja. Ennél hasznosabb háziállatunk még nem volt. Silkie, ez rád is vonatkozik.' },
    { v: 61, who: 'beastboy', text: 'Ha egyszer bevetetted Kryptót harcban, utána a városban is a nyomodban jár! Ugrálva követ mindenhova, mint egy igazi kiskutya. Én is tudok kutya lenni, de ő a kedvenc, mi?' },
    { v: 60, who: 'robin', text: 'Ha a Menü gombon piros felkiáltójelet látsz, aznap még pörgethetsz a Szerencsekeréken! Két új teljesítmény is jár érte: hét napnyi pörgetés és a figura-főnyeremény.' },
    { v: 59, who: 'starfire', text: 'Új a Menüben: a Szerencsekerék! Naponta egyszer ingyen pörgethetsz érméért, kellékért, Kryptóért, és ha nagyon szerencsés vagy, egy figuráért! A kerék a TT2 tofu-rulettjének hangján pörög. Wheeee!' },
    { v: 58, who: 'raven', text: 'A Büfében és a harci kellékmenüben most minden kellék alatt ott áll, hogy mit csinál. Így nem kell kitalálnod, hogy a kutya mire jó. (Harapni. A kutya harapni jó.)' },
    { v: 57, who: 'cyborg', text: 'A Lámpás-gyűrű mellé megjött a lámpás is! Amíg tart a zöld pajzs, a TT2-es Zöld Lámpás forogva lebeg a figurád mellett. Ennél menőbb éjjeli lámpám még nem volt.' },
    { v: 56, who: 'beastboy', text: 'Krypto most már tényleg ott van! A szuperkutya a saját TT2-es 3D figurájával ugrik be köpenyestül, megharapja az ellenfelet, aztán visszaszalad. Jó kutya! Ki a jó kutya?' },
    { v: 55, who: 'kid_pizza', text: 'Új kellékek a Büfében, egyenesen a TT2-ből! Krypto, a szuperkutya rátámad az ellenfélre és elkábítja, a Lámpás-gyűrű pedig zöld pajzsot von köréd. Mamma mia, micsoda kutya!' },
    { v: 54, who: 'robin', text: 'A térképes gyors utazás most a TT2 teleportjával zúg, a harci szünetnek és a megtelt SZUPER mérőnek is saját, eredeti hangja van. Ha meghallod a töltődést: üss!' },
    { v: 53, who: 'cyborg', text: 'Új TT2-hangeffektek! Csippan, ha megszólítasz valakit a városban, harsan a teljesített napi küldetés, és az égés, a kábulat meg a fagyás is az eredeti tofu-hangokat kapta. Csípős!' },
    { v: 52, who: 'beastboy', text: 'Ha beválasztasz a csapatba, megköszönjük, ahogy a TT2-ben! A címképernyőn újfajta bekiabálások vannak, és a stáblista alatt Raven meg Cyborg is elköszön. Dude, ez olyan, mint egy igazi film!' },
    { v: 51, who: 'starfire', text: 'A Gyűjteményben a „Nagy” gombbal teljes méretben megnézheted a figuráinkat! Ujjal forgathatod őket, és megmutatjuk a támadásainkat, a szupert, a táncunkat… és azt is, ahogy elesünk. Az nem olyan glorious.' },
    { v: 50, who: 'raven', text: 'A Blokk-edzés eddig szigorúbb volt, mint az igazi harc. Most pontosan ugyanakkor zöld a kör, mint harcban, és megmondom, ha korán vagy későn nyomtad. Ja, és lift-zene szól. Nem én választottam.' },
    { v: 49, who: 'robin', text: 'Ha visszatérsz, köszöntjük Jump Cityt. Joker ellen Gotham, Lex és Bizarro ellen Metropolis jár a fejünkben, és ezt hangosan is kimondjuk. A Toronyban a vitrinnél pedig elmesélem, mennyire büszke vagyok a gyűjteményünkre!' },
    { v: 48, who: 'cyborg', text: 'Az ütéseknek most súlya van! Aki kap egyet, hátracsúszik a talapzaton, kritikus találatnál és a szuper utolsó csapásánál pedig egy pillanatra megáll az idő. Érzed? Ez a BOOYAH ereje!' },
    { v: 47, who: 'beastboy', text: 'Yo, dude! Sokkal több dumánk van: beszélgetés közben százféleképpen szólunk be, harc előtt jobban felhergeljük magunkat, és ha kipattan egy doboz a boltban, bekiabálunk. Put up dem dukes!' },
    { v: 46, who: 'starfire', text: 'Ó, de jó! Mostantól beszélgetés közben is hallod a hangunkat, mint a TT2-ben: Robin elmélázik, Cyborg BOOYAH-zik, Beast Boy nevet, én pedig örülök. Raven… Raven sóhajt.' },
    { v: 45, who: 'cyborg', text: 'Még többet dumálunk! Ha állsz a városban, beszólunk. Harc előtt felvezetjük a meccset, és Robin örül, ha edzed vagy megveszed a napi ajánlatot. BOOYAH!' },
    { v: 44, who: 'beastboy', text: 'Most már a gonoszok is beszélnek! Hood, Bizarro, Slade, Mr. Chibi, Pingvin és még sokan mások a saját TT2-hangjukon szólalnak meg harc közben. Bizarro kacagása a kedvencem, dude.' },
    { v: 43, who: 'raven', text: 'Két új harci aréna a TT2-ből: Wonder Woman ligája Oán, a Zöld Lámpások bolygóján vár, apám pedig mostantól Apokolipsz tűztengere fölött harcol. Kellemes kirándulást.' },
    { v: 42, who: 'robin', text: 'Harc előtt most már a TT2 felvezető zenéje szól, és csak a „Rajta!”-nál indul a harci dal. A stáblista végére pedig odatettük a kedvencünket: Night Begins to Shine!' },
    { v: 41, who: 'cyborg', text: 'Új zenék a TT2-ből! Hoodnak saját témája van, Joker Gotham, Lex Metropolis zenéjére harcol, Slade a Legion of Doom dallamára, a Gyűjteményben pedig táncolós zene szól. BOOYAH!' },
    { v: 40, who: 'beastboy', text: 'Megnyílt egy kapu a multiverzumba! Átjött rajta egy kék Jinx, egy sötét Silkie és Bwana Beast a méhmalacával. Ez a legfurcsább dolog, amit láttam, dude.' },
    { v: 39, who: 'raven', text: 'A Testvériség Kupa után éjjelente egy csuklyás alak vadászik a parkban. Csuklyás Hood, Rose Wilsonnal és a Másik Mae-Eye-jal. Csak sötétben harcol.' },
    { v: 38, who: 'robin', text: 'Az utolsó TT2-kincsek is megérkeztek: Clark Kent, a Csodaikrek, Sticky Joe, Mr. Chibi, Ős-Silkie és a Másik Mae-Eye. Ezzel 129 figura vár rád!' },
    { v: 37, who: 'raven', text: 'Új sorozat: a Titán-barátok. Apuka Nightwing, Red Arrow, Rose Wilson, Csuklyás Hood, Igazság Bumblebee… és Lady Legasus. Aki egyáltalán nem én vagyok.' },
    { v: 36, who: 'beastboy', text: 'Ez a legviccesebb sorozat, dude: Fürdő-Batman gumikacsával, a Mikulás, George Washington, Hercegnő Silkie, Trigon kötött pulóverben… és Cyborg feje. Csak a feje!' },
    { v: 35, who: 'robin', text: 'A Gyűjteményben a „Rend” gombbal sorozatonként is rendezheted a figurákat. Így rögtön látod, melyik hiányzik még egy sorozatból!' },
    { v: 34, who: 'cyborg', text: 'Liga-toborzás! Két Zöld Lámpás (John Stewart és Jessica Cruz), Kék Bogár, Booster Gold, Black Lightning és Vixen. Már 111 figura van — BOOYAH!' },
    { v: 33, who: 'raven', text: 'A Gonosz Kupa után Bizarro napozik a strandon, Grodd gorillával és Gepárdnővel. Azt mondja, nem akar harcolni. Ez nála azt jelenti, hogy nagyon is akar.' },
    { v: 32, who: 'beastboy', text: 'Furcsa egy banda érkezett: Macskanő, Gepárdnő, Sinestro, Grodd gorilla, Bizarro és a Mocsárlény! Már 105 figura van, dude. A Sorozat-dobozzal könnyebb őket összeszedni.' },
    { v: 31, who: 'kid_geza', text: 'Új a boltban: a Sorozat-doboz! Kiválasztod a sorozatot, és garantáltan olyan figurát kapsz belőle, ami még nincs meg. A Kelet Kupa után nyílik meg.' },
    { v: 30, who: 'starfire', text: 'Jelmezbál! Új sorozat: a Liga-Titánok. Raven Wonder Woman-nek, én Flash-nek, Robin Batmannek, Cyborg Zöld Lámpásnak öltözött, Silkie pedig szuperhős lett. És Bwana Beast is velünk tart!' },
    { v: 29, who: 'robin', text: 'A Menta Kupa után Lex Luthor beköltözik Mr. Mint trezorához, Rébusszal és Pingvinnel. Ha legyőzöd őket, Rébusz figurája a tiéd!' },
    { v: 28, who: 'cyborg', text: 'Megjött az erősítés: Flash, Aquaman, Supergirl, Shazam, Marsbéli Vadász és Sólyomlány! Mind ott vannak a dobozokban, eredeti TT2-es kinézettel. BOOYAH!' },
    { v: 27, who: 'raven', text: 'Rossz hír: új gonoszok kerültek a dobozokba a TT2-ből. Lex Luthor, Darkseid, Rébusz, Pingvin, Méregcsók és Bane. Jó hír: a tieid lehetnek. Gyűjtsd össze mind a hatot!' },
    { v: 26, who: 'beastboy', text: 'A dobozbontás most sokkal menőbb: villanás, és a figura ritkaságának színében ragyog az egész képernyő. Az arany fény legendást jelent, dude!' },
    { v: 25, who: 'starfire', text: 'Nézd, milyen szépek lettünk! A városban és a beszélgetésekben is az igazi TT2-es figuráink látszanak, és ugrálva lépkedünk, mint a játékfigurák!' },
    { v: 24, who: 'cyborg', text: 'Turbó mód, BOOYAH! Harc közben sokkal több a képkocka, eltűnt az idegesítő hibahang, a víz is szebb lett a városban. A tökéletes blokk ablaka szélesebb, és ha túl korán blokkolsz, szólok: nyomd, amikor a kör zöld!' },
    { v: 23, who: 'raven', text: 'A Gonosz, a Menta és a Testvériség Kupa ellenfelei, meg a város erősebb edzői kevésbé ügyesek. Control Freak sem olyan rémes már. Ha mégis elakadsz: jobb figurák a dobozokból, és figyelj a típusokra.' },
    { v: 22, who: 'robin', text: 'Ha kikapsz, adok egy tippet: megmondom, milyen típusú az ellenfél csapata, és melyik figurádat érdemes ellenük bevetni. Egy jó vezér tanul a vereségből!' },
    { v: 21, who: 'robin', text: 'Nem tudod, kit vigyél harcba? A Gyűjteményben a „Legerősebb csapat” gomb kiválasztja a legjobb hármast — a csapatbónuszt és a kombókat is figyelembe veszi.' },
    { v: 20, who: 'starfire', text: 'A trutyis Plasmus és az én szakács-énem nem gyógyul már olyan sokat harc közben, és a Regeneráció is gyengébb lett. Így sokkal igazságosabb!' },
    { v: 19, who: 'beastboy', text: 'Javítás: a Különleges és a DC figurák eddig rossz erővel harcoltak — Batgirl, Kalóz Aqualad és macska-énem túl gyenge volt. Most rendben vannak, és Robin támadásai is erősebbek lettek!' },
    { v: 18, who: 'robin', text: 'Az AUTO harc okosabb lett: rendesen védekezik, gyakran tökéletes blokkal, és időben lecseréli a sérült Titánt. Tipp: a gyakorláshoz továbbra is jobb, ha te irányítasz!' },
    { v: 17, who: 'cyborg', text: 'A BLOKK gomb most szól, ha jön a támadás: sárgán villog, és amikor zölden világít, akkor nyomd — az a tökéletes blokk! BOOYAH!' },
    { v: 16, who: 'robin', text: 'Könnyű nehézségen a blokk is megbocsátóbb: sokkal tovább tart a zöld, tökéletes blokk ablak, így könnyebb visszaverni a támadásokat.' },
    { v: 15, who: 'cyborg', text: 'Ha akadozik a játék, a Beállításokban kapcsold be a Takarékos módot: kisebb belső felbontás, simább játék gyenge gépen is. Ha lassú, a játék magától is lejjebb veszi a felbontást.' },
    { v: 14, who: 'raven', text: 'Az ellenfelek nyugodtabbak lettek: ritkábban védekeznek, és nem lőnek el azonnal minden támadást. Ha még mindig nehéz, a Beállításokban állíts Könnyű nehézségre.' },
    { v: 13, who: 'starfire', text: 'Még többet beszélünk! A címképernyőn bekiabálunk, gyógyuláskor megköszönjük, a teljesített napi küldetésnek örülünk, és köszöntjük az éjszakát meg a reggelt is!' },
    { v: 12, who: 'cyborg', text: 'Végre nálam is szól minden: ha eltalálnak, kiesek vagy nyerek. A harc elején a csapatod első Titánja kiáltja a „Rajta!”-t, a boltban pedig köszönünk. BOOYAH!' },
    { v: 11, who: 'raven', text: 'A Gonosz Kupa után Wonder Woman vár a Csatakupola mellett az Igazság Ligájával. Éjjelente pedig Joker kószál a téren a pizzéria előtt… vigyázz vele.' },
    { v: 10, who: 'robin', text: 'Vendégek érkeztek a TT2-ből: Superman, Wonder Woman, Batman Beyond és Batgirl — és sajnos Joker meg Harley Quinn is. Mind a legendás és epikus dobozokban!' },
    { v: 9, who: 'cyborg', text: 'Új harci terepek a TT2-ből: a Torony teteje, a H.I.V.E. bázis, a Csatakupolában az Igazság Csarnoka, a strandon Themyscira, a Trezorban pedig egy titkos barlang. Mint a régi szép időkben!' },
    { v: 8, who: 'raven', text: 'Gyűjtsd össze a teljes Retró, Radikális vagy Különleges sorozatot: mindegyik egy teljesítményt és sok érmét ér. A Gyűjteményben látod, hol tartasz.' },
    { v: 7, who: 'beastboy', text: 'Hat különleges változat a dobozokban: Nightwing, Rettenetes Starfire, Robot Brother Blood, Kalóz Aqualad, Marsi Beast Boy… és én, macskaként! Miaú, dude!' },
    { v: 6, who: 'robin', text: 'Új legendás sorozat a dobozokban: a Radikális Titánok! Punk Robin, Raven, Starfire, Beast Boy, Cyborg — és Radikális Silkie beatboxszal.' },
    { v: 5, who: 'cyborg', text: 'A támadások is az eredeti TT2-es képességhangokkal szólnak: bot-csapás, madárrang, gorillaütés, lézerszem és még sok más. BOOYAH!' },
    { v: 4, who: 'starfire', text: 'Ha a saját TT2-es fájljaidat használod, harc közben a Titánok az eredeti hangjukon szólalnak meg, az új figurák nevét pedig a doboznyitáskor a bemondó mondja be!' },
    { v: 3, who: 'robin', text: 'Új epikus sorozat a dobozokban: a Retró Titánok! Retró Robin, Raven, Starfire, Beast Boy és Cyborg, egyenesen a 80-as évekből.' },
    { v: 3, who: 'cyborg', text: 'A Gyűjteményben a figurát ujjal körbe tudod forgatni, és ha rábökösz, táncol egyet. BOOYAH!' },
    { v: 2, who: 'controlfreak', text: 'Csatornaváltás! A Képregényboltban mostantól az én Titán-kvízem megy: 8 kérdés a figurákról, a gyors válasz több pontot ér!' },
    { v: 2, who: 'beastboy', text: 'A kvízben „Ki ez a figura?” kérdések is vannak: csak az árnyékát látod. Dude, ez kemény!' },
    { v: 1, who: 'beastboy', text: 'A Képregényboltban Figura-memória van! Párosítsd a figurákat minél kevesebb lépésből, érméért.' },
    { v: 1, who: 'cyborg', text: 'A Csatakupolában Heti kihívás vár: hétfőnként új szabály, a végén prémium figura. BOOYAH!' },
    { v: 1, who: 'raven', text: 'Harc közben koppints a felső névpanelre, vagy nyomd meg a C-t: megmutatja a figura erősségeit és állapotait.' },
    { v: 1, who: 'starfire', text: 'Minden nap 3 napi küldetés (bal felső sarok, vagy Q), a menüben pedig ott a Profil és a rekordjaid!' },
    { v: 1, who: 'robin', text: 'A térképen a kék épületnevekre koppintva gyorsan utazhatsz. És vigyázz: néha esik, sőt villámlik is!' },
    { v: 1, who: 'cyborg', text: 'Új figurák: Mad Mod a Pizzéria előtti téren vár, Larry a keleti parton bujkál, Killer Moth a dobozokban.' },
    { v: 1, who: 'raven', text: 'És ha legyőzted Red X-et és a Testvériség Kupát… beszélj velem a parkban. Valami sötét közeleg.' },
  ];

  // a még nem hallott újdonságok, vagy ha nincs ilyen, az összes
  // görgethető lista, karakterek és hang nélkül
  TT.showNews = function (cb) {
    const U = TT.U, D = TT.D;
    const seen = TT.settings.newsSeen || 0;
    TT.settings.newsSeen = TT.NEWS_VERSION;
    TT.store.writeSettings();
    const list = TT.NEWS.slice().sort((a, b) => b.v - a.v);
    const X = 90, W = TT.W - 180, Y0 = 92;
    let rows = null, total = 0, scroll = 0, drag = null;
    const layout = (ctx) => {
      rows = list.map((n) => {
        const lines = D.wrap(ctx, n.text, W - 100, 16);
        return { n, lines, h: 26 + lines.length * 21 };
      });
      total = rows.reduce((a, r) => a + r.h + 10, 0);
    };
    TT.audio.sfx('select');
    TT.ui.push({
      update() {
        const I = TT.input;
        const max = Math.max(0, total - (TT.BOT - Y0 - 24));
        if (I.hit('back') || I.hit('ok') || I.tapIn(TT.R - 86, TT.TOP + 6, 78, 78)) {
          TT.audio.sfx('back');
          this.close();
          if (cb) cb();
          return;
        }
        if (I.wheel) scroll += I.wheel * 0.6;
        if (I.act('down')) scroll += 9;
        if (I.act('up')) scroll -= 9;
        for (const t of I.taps) drag = { id: t.id, y: t.y, s: scroll };
        if (drag) {
          const pp = I.pointers.get(drag.id);
          if (!pp) drag = null;
          else scroll = drag.s - (pp.y - drag.y);
        }
        scroll = U.clamp(scroll, 0, max);
      },
      draw(ctx) {
        if (!rows) layout(ctx);
        ctx.save();
        D.backdrop(ctx, '#3a2a9c', '#0f0930');
        D.banner(ctx, 'FRISSÍTÉSEK', TT.W / 2, TT.TOP + 40, { size: 36, color: '#e0349a' });
        D.button(ctx, TT.R - 78, TT.TOP + 14, 58, 58, '×', { color: '#e8354d', size: 34 });
        ctx.beginPath();
        ctx.rect(TT.L, Y0 - 6, TT.VW, TT.BOT - Y0 + 6);
        ctx.clip();
        let y = Y0 - scroll;
        for (const r of rows) {
          if (y + r.h > Y0 - 10 && y < TT.BOT) {
            const isNew = r.n.v > seen;
            D.panel(ctx, X, y, W, r.h, { fill: isNew ? '#3a2a7a' : '#2b1e5c', r: 12, lw: 2.5, stroke: isNew ? '#ffd23f' : '#120a2c', shadow: false });
            if (isNew) {
              D.panel(ctx, X + W - 56, y + 6, 46, 20, { fill: '#e84545', r: 8, lw: 2, shadow: false });
              D.text(ctx, 'ÚJ', X + W - 33, y + 16, { size: 13, align: 'center' });
            }
            r.lines.forEach((l, i) => D.text(ctx, l, X + 18, y + 20 + i * 21, { size: 16, color: isNew ? '#ffffff' : '#d8d0f0', lw: 3 }));
          }
          y += r.h + 10;
        }
        ctx.restore();
      },
    });
  };

  // van-e még el nem olvasott frissítés (a gombokon ÚJ jelzés)
  TT.newsPending = () => (TT.settings.newsSeen || 0) < TT.NEWS_VERSION;
})(window.TT);
