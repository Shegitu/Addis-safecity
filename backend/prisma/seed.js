
// Seeds languages, categories, response teams, routing rules, FAQs, demo accounts
// and (optionally) clearly-labelled SAMPLE incidents.

import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const generated = !process.env.SEED_PASSWORD;
const PASSWORD =
  process.env.SEED_PASSWORD ||
  `Sc-${crypto.randomBytes(6).toString('hex')}9`;

const languages = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', dir: 'ltr' },
  { code: 'om', name: 'Afaan Oromo', nativeName: 'Afaan Oromoo', dir: 'ltr' },
  { code: 'ti', name: 'Tigrinya', nativeName: 'ትግርኛ', dir: 'ltr' },
];

const categories = [
  {
    key: 'fire', color: '#DC2626', icon: 'flame',
    p: 'CRITICAL', em: true,
    en: 'Fire emergencies', am: 'የእሳት አደጋ',
    om: 'Balaa ibiddaa', ti: 'ናይ ሓዊ ሓደጋ',
    teams: ['FIRE'],
  },
  {
    key: 'flooding', color: '#0284C7', icon: 'waves',
    p: 'HIGH', em: true,
    en: 'Flooding and drainage problems',
    am: 'ጎርፍና የፍሳሽ ችግሮች',
    om: 'Lolaa fi rakkoo ujummoo bishaanii',
    ti: 'ጎርፍን ናይ ፍሳሽ ጸገማትን',
    teams: ['FLOOD', 'INFRASTRUCTURE'],
  },
  {
    key: 'road-accident', color: '#C2410C', icon: 'car',
    p: 'HIGH', em: true,
    en: 'Road accidents', am: 'የመንገድ አደጋዎች',
    om: 'Balaa daandii', ti: 'ናይ መንገዲ ሓደጋታት',
    teams: ['POLICE', 'MEDICAL', 'TRAFFIC'],
  },
  {
    key: 'traffic', color: '#D97706', icon: 'traffic-cone',
    p: 'MEDIUM',
    en: 'Traffic congestion and road blockages',
    am: 'የትራፊክ መጨናነቅና የመንገድ መዘጋት',
    om: 'Wal-qabsiisa tiraafikaa fi cufamuu daandii',
    ti: 'መጥለቅለቕ ትራፊክን ምዕጻው መንገዲን',
    teams: ['TRAFFIC'],
  },
  {
    key: 'collapse', color: '#92400E', icon: 'building-2',
    p: 'CRITICAL', em: true,
    en: 'Building collapse and other disasters',
    am: 'የሕንጻ መደርመስና ሌሎች አደጋዎች',
    om: 'Diigamuu caasaa fi balaa biroo',
    ti: 'ምፍራስ ህንጻን ካልኦት ሓደጋታትን',
    teams: ['FLOOD', 'FIRE', 'MEDICAL'],
  },
  {
    key: 'medical', color: '#E11D48', icon: 'heart-pulse',
    p: 'CRITICAL', em: true,
    en: 'Medical emergencies',
    am: 'የሕክምና አስቸኳይ ሁኔታዎች',
    om: 'Haala hatattama yaalaa',
    ti: 'ናይ ሕክምና ህጹጽ ኩነታት',
    teams: ['MEDICAL'],
  },
  {
    key: 'pothole', color: '#78716C', icon: 'construction',
    p: 'MEDIUM',
    en: 'Damaged roads and potholes',
    am: 'የተበላሹ መንገዶችና ጉድጓዶች',
    om: 'Daandii miidhamee fi boolla',
    ti: 'ዝተበላሹ መንገድን ጉድጓድን',
    teams: ['INFRASTRUCTURE'],
  },
  {
    key: 'streetlight', color: '#CA8A04', icon: 'lightbulb-off',
    p: 'LOW',
    en: 'Broken streetlights',
    am: 'የተበላሹ የመንገድ መብራቶች',
    om: 'Ibsa daandii cabe',
    ti: 'ዝተበላሹ መብራህቲ መንገዲ',
    teams: ['INFRASTRUCTURE'],
  },
  {
    key: 'waste', color: '#65A30D', icon: 'trash-2',
    p: 'LOW',
    en: 'Solid waste and overflowing bins',
    am: 'ደረቅ ቆሻሻና የሞሉ ማጠራቀሚያዎች',
    om: 'Kosii cimaa fi qabduu kosii guutame',
    ti: 'ድርቂ ጎሓፍን ዝመልአ ኮንቴነራትን',
    teams: ['WASTE'],
  },
  {
    key: 'pollution', color: '#7C3AED', icon: 'wind',
    p: 'MEDIUM',
    en: 'Environmental pollution',
    am: 'የአካባቢ ብክለት',
    om: 'Faalama naannoo',
    ti: 'ናይ ከባቢ ብክለት',
    teams: ['WASTE', 'INFRASTRUCTURE'],
  },
  {
    key: 'other', color: '#64748B', icon: 'wrench',
    p: 'LOW',
    en: 'Other public infrastructure problems',
    am: 'ሌሎች የሕዝብ መሠረተ ልማት ችግሮች',
    om: 'Rakkoolee bu\'uuraalee uummataa biroo',
    ti: 'ካልኦት ናይ ህዝባዊ መሰረተ ልማት ጸገማት',
    teams: ['INFRASTRUCTURE'],
  },
];

const teams = [
  { type: 'FIRE', name: 'Fire and Rescue Services', email: 'fire@safecity.example' },
  { type: 'POLICE', name: 'Police', email: 'police@safecity.example' },
  { type: 'MEDICAL', name: 'Medical and Ambulance Services', email: 'medical@safecity.example' },
  { type: 'TRAFFIC', name: 'Traffic Management', email: 'traffic@safecity.example' },
  { type: 'FLOOD', name: 'Flood and Disaster Response', email: 'flood@safecity.example' },
  { type: 'INFRASTRUCTURE', name: 'Municipal Infrastructure and Maintenance', email: 'infrastructure@safecity.example' },
  { type: 'WASTE', name: 'Waste Management Services', email: 'waste@safecity.example' },
];

const faqs = [
  {
    questionEn: 'How do I report an incident?',
    answerEn: 'Sign in, choose "Report an incident", pick a category, describe what happened, confirm the location on the map, add photos or a video if you can, then send. You will get a reference code to track your report.',
    questionAm: 'ክስተት እንዴት ሪፖርት አደርጋለሁ?',
    answerAm: 'ይግቡ፣ «ክስተት ሪፖርት አድርግ» ን ይምረጡ፣ ምድብ ይምረጡ፣ የሆነውን ይግለጹ፣ ቦታውን በካርታ ላይ ያረጋግጡ፣ ካለዎት ፎቶ ወይም ቪዲዮ ያክሉ፣ ከዚያ ይላኩ። ሪፖርትዎን ለመከታተል የማመሳከሪያ ኮድ ያገኛሉ።',
    questionOm: 'Taatee akkamitti gabaasuu danda\'a?',
    answerOm: 'Seenaa, "Taatee gabaasi" filadhaa, gosa filadhaa, wanta ta\'e ibsaa, iddoo kaartaa irratti mirkaneessaa, suuraa ykn viidiyoo yoo qabaattan itti dabalaa, achiis ergaa. Gabaasa keessan hordofuuf koodii wabii ni argattu.',
    questionTi: 'ኩነት ብኸመይ ከጸብጽብ?',
    answerTi: 'ኣቲኹም፣ «ኩነት ጸብጽብ» ምረጹ፣ ምድብ ምረጹ፣ ዝኾነ ግለጹ፣ ቦታ ኣብ ካርታ ኣረጋግጹ፣ እንተሃልዩ ስእሊ ወይ ቪድዮ ወስኹ፣ ድሕሪኡ ሰዲዱ። ጸብጻብኩም ንምክትታል መርኣዩ ኮድ ክትረኽቡ ኢኹም።',
  },
  {
    questionEn: 'Is SafeCity an emergency service?',
    answerEn: 'No. SafeCity does not dispatch emergency services. In an emergency, contact the official emergency service directly and do not wait for this app. Reports here are reviewed by platform administrators and passed to response team accounts on the platform.',
    questionAm: 'ሴፍሲቲ የአስቸኳይ አገልግሎት ነው?',
    answerAm: 'አይደለም። ሴፍሲቲ የአስቸኳይ አገልግሎትን አይልክም። በአስቸኳይ ጊዜ ኦፊሴላዊውን የአስቸኳይ አገልግሎት በቀጥታ ያግኙ፤ መተግበሪያውን አይጠብቁ። እዚህ የሚላኩ ሪፖርቶች በመድረኩ አስተዳዳሪዎች ተገምግመው በመድረኩ ላሉ የምላሽ ቡድን መለያዎች ይተላለፋሉ።',
    questionOm: 'SafeCity tajaajila hatattamaa moo?',
    answerOm: 'Miti. SafeCity tajaajila hatattamaa hin erguu. Yeroo hatattamaa tajaajila hatattamaa ogummaa kallattiin quunnamaa; appii kana hin eegiinaa. Gabaasni as galu bulchitoota pilaatfoormii irraa ilaalamee gara gareewwan deebii pilaatfoormii keessaatti dabarfama.',
    questionTi: 'ሴፍሲቲ ናይ ህጹጽ ኣገልግሎት ድዩ?',
    answerTi: 'ኣይኮነን። ሴፍሲቲ ህጹጽ ኣገልግሎት ኣይልእኽን። ኣብ ህጹጽ እዋን ንወግዓዊ ህጹጽ ኣገልግሎት ብቐጥታ ርከቡ፤ ንዚ ኣፕሊኬሽን ኣይትጽበዩ። ኣብዚ ዝቐርቡ ጸብጻባት ብኣመሓደርቲ መድረኽ ይግምገሙን ናብ ኣብ መድረኽ ዘለዉ ጉጅለታት ምላሽ ይመሓላለፉን።',
  },
  {
    questionEn: 'What information should my report include?',
    answerEn: 'What happened, exactly where (use the map), when it happened, and photos or a short video if it is safe to take them. Never put yourself in danger to take a photo.',
    questionAm: 'ሪፖርቴ ምን መረጃ ማካተት አለበት?',
    answerAm: 'ምን እንደተፈጠረ፣ በትክክል የት እንደሆነ (ካርታውን ይጠቀሙ)፣ መቼ እንደተፈጠረ፣ እንዲሁም ለመውሰድ ደህንነቱ የተጠበቀ ከሆነ ፎቶ ወይም አጭር ቪዲዮ። ፎቶ ለማንሳት ራስዎን አደጋ ላይ አይጣሉ።',
    questionOm: 'Gabaasni koo odeeffannoo maal qabaachuu qaba?',
    answerOm: 'Wanta ta\'e, iddoo sirrii (kaartaa fayyadamaa), yeroo ta\'e, fi yoo nageenyi isaa eegame suuraa ykn viidiyoo gabaabaa. Suuraa kaasuuf of balaa keessa hin galchinaa.',
    questionTi: 'ጸብጻበይ እንታይ ሓበሬታ ክትሓዝ ኣለዋ?',
    answerTi: 'እንታይ ከም ዝተኸወነ፣ ብትኽክል ኣበይ ከም ዝኾነ (ካርታ ተጠቐሙ)፣ መዓስ ከም ዝተኸወነ፣ ከምኡ’ውን ውሕስነቱ እንተተሓልዩ ስእሊ ወይ ሓጺር ቪድዮ። ስእሊ ንምውሳድ ንነብስኹም ኣብ ሓደጋ ኣይተእትዉ።',
  },
  {
    questionEn: 'What do the report statuses mean?',
    answerEn: 'Submitted: we received it. Under Verification: an administrator is checking it. Verified: confirmed as a real issue. Assigned: given to a response team account. Responding: a team is working on it. Resolved: the work is done. Rejected / Invalid: it could not be confirmed. Unable to Resolve: the team could not fix it. Reopened: it is being looked at again. Cancelled: you withdrew it.',
    questionAm: 'የሪፖርት ሁኔታዎች ምን ማለት ናቸው?',
    answerAm: 'ተልኳል፦ ደርሶናል። በማረጋገጥ ላይ፦ አስተዳዳሪ እየፈተሸው ነው። ተረጋግጧል፦ እውነተኛ ችግር መሆኑ ተረጋግጧል። ተመድቧል፦ ለምላሽ ቡድን ተሰጥቷል። ምላሽ እየተሰጠ ነው፦ ቡድን እየሰራ ነው። ተፈቷል፦ ሥራው ተጠናቋል። ውድቅ / ልክ ያልሆነ፦ ማረጋገጥ አልተቻለም። መፍታት አልተቻለም፦ ቡድኑ ማስተካከል አልቻለም። እንደገና ተከፍቷል፦ በድጋሚ እየታየ ነው። ተሰርዟል፦ እርስዎ አንስተውታል።',
    questionOm: 'Haalonni gabaasaa maal jechuu dha?',
    answerOm: 'Ergameera: nu bira ga\'eera. Mirkaneessaa jira: bulchaan ilaalaa jira. Mirkanaa\'eera: rakkoo dhugaa ta\'uun mirkanaa\'eera. Ramadameera: gareetti kennameera. Deebii kennaa jira: gareen irratti hojjetaa jira. Furameera: hojiin xumurameera. Kufaa / Hin sirrii: mirkaneessuun hin danda\'amne. Furuun hin danda\'amne: gareen sirreessuu hin dandeenye. Deebi\'ee banameera: irra deebi\'amee ilaalamaa jira. Haqameera: ofumaa haqxaniittu.',
    questionTi: 'ኩነታት ጸብጻብ እንታይ ማለት እዮም?',
    answerTi: 'ተሰዲዱ፦ በጺሑና። ኣብ ምርግጋጽ፦ ኣመሓዳሪ የረጋግጾ ኣሎ። ተረጋጊጹ፦ ሓቀኛ ጸገም ምዃኑ ተረጋጊጹ። ተመዲቡ፦ ንጉጅለ ምላሽ ተዋሂቡ። ምላሽ ይወሃብ ኣሎ፦ ጉጅለ የዕዪ ኣሎ። ተፈቲሑ፦ ዕዮ ተወዲኡ። ተነጺጉ / ቅኑዕ ዘይኮነ፦ ክረጋገጽ ኣይተኻእለን። ክፍታሕ ኣይተኻእለን፦ ጉጅለ ክፈትሖ ኣይከኣለን። ዳግማይ ተኸፊቱ፦ ዳግም ይርአ ኣሎ። ተሰሪዙ፦ ንስኻትኩም ሰሪዝኩምዎ።',
  },
  {
    questionEn: 'How do I track my report?',
    answerEn: 'Open "My Reports" and select your report. You will see its status, history and public updates, and you will get a notification whenever something changes.',
    questionAm: 'ሪፖርቴን እንዴት መከታተል እችላለሁ?',
    answerAm: '«ሪፖርቶቼ» ን ይክፈቱና ሪፖርትዎን ይምረጡ። ሁኔታውን፣ ታሪኩንና ይፋዊ ማሻሻያዎችን ያያሉ፤ የሆነ ነገር በተቀየረ ቁጥር ማሳወቂያ ያገኛሉ።',
    questionOm: 'Gabaasa koo akkamitti hordofuu danda\'a?',
    answerOm: '"Gabaasawwan koo" bani, gabaasa keessan filadhaa. Haala, seenaa fi odeeffannoo ifaa ni argitu; yeroo wanti jijjiirame hundumaa beeksisa argattu.',
    questionTi: 'ጸብጻበይ ብኸመይ ክከታተል?',
    answerTi: '«ጸብጻባተይ» ክፈቱ፣ ጸብጻብኩም ምረጹ። ኩነታቱ፣ ታሪኹን ህዝባዊ ሓበሬታን ክትርእዩ ኢኹም፤ ዝኾነ ነገር ምስ ተቐየረ ሓበሬታ ክትረኽቡ ኢኹም።',
  },
  {
    questionEn: 'Can I report without sharing my exact location?',
    answerEn: 'Yes. You can pick the location by hand on the map instead of using GPS. Other residents only see an approximate position on the community map.',
    questionAm: 'ትክክለኛ አካባቢዬን ሳላጋራ ሪፖርት ማድረግ እችላለሁ?',
    answerAm: 'አዎ። ጂፒኤስ ከመጠቀም ይልቅ ቦታውን በካርታ ላይ በእጅ መምረጥ ይችላሉ። ሌሎች ነዋሪዎች በማኅበረሰብ ካርታው ላይ ግምታዊ ቦታ ብቻ ያያሉ።',
    questionOm: 'Iddoo koo sirrii osoo hin qooduin gabaasuu nan danda\'aa?',
    answerOm: 'Eeyyee. GPS fayyadamuu mannaa iddoo kaartaa irratti harkaan filachuu dandeessu. Jiraattonni biroo kaartaa hawaasaa irratti iddoo tilmaamaa qofa argu.',
    questionTi: 'ብትኽክል ዘለኹሉ ቦታ ከይሃብኩ ክጸብጽብ ይኽእል ዶ?',
    answerTi: 'እወ። ጂፒኤስ ኣብ ክጥቀሙ ካብ ምጥቃም ኣብ ካርታ ብኢድ ቦታ ክትመርጹ ትኽእሉ። ካልኦት ነበርቲ ኣብ ናይ ማሕበረሰብ ካርታ ግምታዊ ቦታ ጥራይ ይርእዩ።',
  },
  {
    questionEn: 'Who can see my name?',
    answerEn: 'Platform administrators can see who sent a report. If you choose "Hide my identity from response teams", teams and city officials will not see your name. Residents never see who reported an incident.',
    questionAm: 'ስሜን ማን ሊያይ ይችላል?',
    answerAm: 'የመድረኩ አስተዳዳሪዎች ሪፖርቱን ማን እንደላከ ማየት ይችላሉ። «ማንነቴን ከምላሽ ቡድኖች ደብቅ» ን ከመረጡ ቡድኖችና የከተማ ባለሥልጣናት ስምዎን አያዩም። ነዋሪዎች ሪፖርቱን ማን እንዳደረገ አያዩም።',
    questionOm: 'Maqaa koo eenyutu argaa?',
    answerOm: 'Bulchitoonni pilaatfoormii eenyutu gabaasa erge ni argu. "Eenyummaa koo gareewwan deebiirraa dhoksi" yoo filattan, gareewwan fi qondaaltonni magaalaa maqaa keessan hin argan. Jiraattonni eenyutu gabaase hin argan.',
    questionTi: 'ስመይ መን ክርእዮ ይኽእል?',
    answerTi: 'ኣመሓደርቲ መድረኽ መን ከም ዘቕረበ ክርእዩ ይኽእሉ። «ማንነተይ ካብ ጉጅለታት ምላሽ ሕባእ» እንተመሪጽኩም ጉጅለታትን ሓለፍቲ ከተማን ስምኩም ኣይርእዩን። ነበርቲ መን ከም ዘቕረበ ኣይርእዩን።',
  },
  {
    questionEn: 'Which languages and voice features are supported?',
    answerEn: 'The app works in English, Amharic, Afaan Oromo and Tigrinya. You can dictate a description or record a voice note, and listen to text read aloud. Speech recognition and read-aloud depend on your browser and device, so if a language is not supported you can type or attach a voice recording instead.',
    questionAm: 'የትኞቹ ቋንቋዎችና የድምጽ ባህሪያት ይደገፋሉ?',
    answerAm: 'መተግበሪያው በእንግሊዝኛ፣ በአማርኛ፣ በአፋን ኦሮሞ እና በትግርኛ ይሰራል። መግለጫ በድምጽ መናገር ወይም የድምጽ መልእክት መቅዳት እንዲሁም ጽሑፍ በድምጽ እንዲነበብ ማድረግ ይችላሉ። የንግግር ለይቶ ማወቅና የማንበብ ባህሪ በአሳሽዎና በመሣሪያዎ ላይ ይወሰናል፤ ቋንቋው ካልተደገፈ መተየብ ወይም የድምጽ ቅጂ ማያያዝ ይችላሉ።',
    questionOm: 'Afaanonni fi amaloonni sagalee kam deeggaramu?',
    answerOm: 'Appiin Afaan Ingiliffaa, Amaariffaa, Afaan Oromoo fi Tigiriñaan hojjeta. Ibsa sagaleedhaan dubbachuu ykn ergaa sagalee waraabuu, akkasumas barreeffama sagaleedhaan dubbisisuu dandeessu. Beekumsi sagalee fi dubbisuun sagalee bilbila/biraauzara keessaniitiin murtaa\'a; afaan yoo hin deeggaramne barreessuu ykn waraabbii sagalee maxxansuu dandeessu.',
    questionTi: 'ኣየኖት ቋንቋታትን ናይ ድምጺ ባህርያትን ይድገፉ?',
    answerTi: 'እቲ ኣፕሊኬሽን ብእንግሊዝኛ፣ ኣማርኛ፣ ኣፋን ኦሮሞን ትግርኛን ይሰርሕ። መግለጺ ብድምጺ ክትዛረቡ ወይ ድምጺ ክትቕርጹ ከምኡውን ጽሑፍ ብድምጺ ክትሰምዑ ትኽእሉ። ምፍላጥ ዘረባን ምንባብን ኣብ ብሮውዘርን መሳርሒን ዝምርኮስ እዩ፤ ቋንቋ እንተዘይተደጊፉ ክትጽሕፉ ወይ ቅጂ ድምጺ ክትሰዱ ትኽእሉ።',
  },
];

const demo = [
  { k: 'pothole', n: 'Bole', lat: 8.9954, lng: 38.7869, s: 'VERIFIED', t: 'Deep pothole near the main junction' },
  { k: 'waste', n: 'Kirkos', lat: 9.0051, lng: 38.7622, s: 'ASSIGNED', t: 'Overflowing waste bin on the corner' },
  { k: 'streetlight', n: 'Arada', lat: 9.0352, lng: 38.7521, s: 'RESPONDING', t: 'Streetlight out on the main road' },
  { k: 'flooding', n: 'Lideta', lat: 9.0121, lng: 38.7301, s: 'VERIFIED', t: 'Blocked drain flooding the road' },
  { k: 'traffic', n: 'Yeka', lat: 9.0453, lng: 38.7952, s: 'RESOLVED', t: 'Road blocked by a broken-down truck' },
  { k: 'pothole', n: 'Bole', lat: 8.9961, lng: 38.7875, s: 'SUBMITTED', t: 'Another pothole, same junction' },
  { k: 'waste', n: 'Kolfe Keranio', lat: 9.0201, lng: 38.6903, s: 'UNDER_VERIFICATION', t: 'Uncollected waste for several days' },
  { k: 'road-accident', n: 'Addis Ketema', lat: 9.0302, lng: 38.7351, s: 'RESOLVED', t: 'Minor collision blocking one lane' },
  { k: 'pollution', n: 'Akaky Kaliti', lat: 8.9003, lng: 38.7902, s: 'REJECTED', t: 'Smell near the factory (could not be confirmed)' },
  { k: 'streetlight', n: 'Nifas Silk-Lafto', lat: 8.9752, lng: 38.7401, s: 'VERIFIED', t: 'Dark street, three lights out' },
  { k: 'flooding', n: 'Gulele', lat: 9.0602, lng: 38.7301, s: 'UNABLE_TO_RESOLVE', t: 'Overflowing culvert after rain' },
  { k: 'waste', n: 'Kirkos', lat: 9.0058, lng: 38.7631, s: 'SUBMITTED', t: 'Bin overflowing again' },
];

const STEPS = [
  'SUBMITTED',
  'UNDER_VERIFICATION',
  'VERIFIED',
  'ASSIGNED',
  'RESPONDING',
  'RESOLVED',
];

const rc = () =>
  `ASC-DEMO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

async function main() {
  console.log('Seeding Addis SafeCity...');

  // Hash the password once and use it for all demo accounts.
  const hash = await bcrypt.hash(PASSWORD, 12);

  // Languages
  for (const l of languages) {
    await prisma.supportedLanguage.upsert({
      where: { code: l.code },
      update: {},
      create: l,
    });
  }

  // Response teams and team accounts
  const teamByType = {};

  for (const t of teams) {
    const row = await prisma.responseTeam.upsert({
      where: { name: t.name },
      update: {},
      create: {
        name: t.name,
        type: t.type,
        description: `${t.name} (demo team account)`,
      },
    });

    teamByType[t.type] = row;

    // IMPORTANT: update existing team-account passwords too.
    const u = await prisma.user.upsert({
      where: { email: t.email },
      update: {
        passwordHash: hash,
        name: `${t.name} (demo)`,
        role: 'TEAM',
      },
      create: {
        name: `${t.name} (demo)`,
        email: t.email,
        passwordHash: hash,
        role: 'TEAM',
        preference: { create: {} },
      },
    });

    await prisma.teamMember.upsert({
      where: {
        userId_teamId: {
          userId: u.id,
          teamId: row.id,
        },
      },
      update: {},
      create: {
        userId: u.id,
        teamId: row.id,
      },
    });
  }

  // Incident categories and routing rules
  const catByKey = {};
  let order = 0;

  for (const c of categories) {
    const row = await prisma.incidentCategory.upsert({
      where: { key: c.key },
      update: {},
      create: {
        key: c.key,
        nameEn: c.en,
        nameAm: c.am,
        nameOm: c.om,
        nameTi: c.ti,
        color: c.color,
        icon: c.icon,
        defaultPriority: c.p,
        isEmergency: Boolean(c.em),
        sortOrder: order++,
      },
    });

    catByKey[c.key] = row;

    for (const [i, type] of c.teams.entries()) {
      await prisma.routingRule.upsert({
        where: {
          categoryId_teamId: {
            categoryId: row.id,
            teamId: teamByType[type].id,
          },
        },
        update: {},
        create: {
          categoryId: row.id,
          teamId: teamByType[type].id,
          sortOrder: i,
        },
      });
    }
  }

  // Admin, authority and resident demo accounts
  const people = [
    {
      name: 'SafeCity Administrator (demo)',
      email: 'admin@safecity.example',
      role: 'ADMIN',
    },
    {
      name: 'City Authority Officer (demo)',
      email: 'authority@safecity.example',
      role: 'AUTHORITY',
    },
    {
      name: 'Demo Resident',
      email: 'resident@safecity.example',
      role: 'RESIDENT',
    },
  ];

  const users = {};

  for (const p of people) {
    // IMPORTANT: update existing account password hashes.
    users[p.role] = await prisma.user.upsert({
      where: { email: p.email },
      update: {
        passwordHash: hash,
        name: p.name,
        role: p.role,
      },
      create: {
        ...p,
        passwordHash: hash,
        preference: { create: {} },
      },
    });
  }

  // FAQs
  if ((await prisma.fAQ.count()) === 0) {
    await prisma.fAQ.createMany({
      data: faqs.map((f, i) => ({
        ...f,
        sortOrder: i,
      })),
    });
  }

  // Sample incidents
  if (
    process.env.SEED_DEMO_INCIDENTS !== 'false' &&
    (await prisma.incident.count({ where: { isDemo: true } })) === 0
  ) {
    const admin = users.ADMIN;

    for (const [i, d] of demo.entries()) {
      const cat = catByKey[d.k];
      const created = new Date(Date.now() - (i + 1) * 5 * 3600_000);

      const inc = await prisma.incident.create({
        data: {
          referenceCode: rc(),
          title: `[SAMPLE] ${d.t}`,
          description:
            'SAMPLE / SIMULATED DATA for demonstration only. This is not a real incident.',
          categoryId: cat.id,
          status: d.s,
          priority: cat.defaultPriority,
          latitude: d.lat,
          longitude: d.lng,
          locationSource: 'MANUAL',
          neighborhood: d.n,
          address: `${d.n}, Addis Ababa (sample location)`,
          occurredAt: created,
          reporterId: users.RESIDENT.id,
          isDemo: true,
          createdAt: created,
          verifiedAt: [
            'VERIFIED',
            'ASSIGNED',
            'RESPONDING',
            'RESOLVED',
            'UNABLE_TO_RESOLVE',
          ].includes(d.s)
            ? new Date(created.getTime() + 40 * 60_000)
            : null,
          firstResponseAt: ['RESPONDING', 'RESOLVED'].includes(d.s)
            ? new Date(created.getTime() + 120 * 60_000)
            : null,
          resolvedAt:
            d.s === 'RESOLVED'
              ? new Date(created.getTime() + 240 * 60_000)
              : null,
        },
      });

      const path =
        d.s === 'REJECTED'
          ? ['SUBMITTED', 'UNDER_VERIFICATION', 'REJECTED']
          : d.s === 'UNABLE_TO_RESOLVE'
            ? ['SUBMITTED', 'VERIFIED', 'ASSIGNED', 'UNABLE_TO_RESOLVE']
            : STEPS.slice(0, STEPS.indexOf(d.s) + 1);

      let prev = null;

      for (const [j, st] of path.entries()) {
        await prisma.incidentStatusHistory.create({
          data: {
            incidentId: inc.id,
            fromStatus: prev,
            toStatus: st,
            changedById: j === 0 ? users.RESIDENT.id : admin.id,
            createdAt: new Date(created.getTime() + j * 30 * 60_000),
          },
        });

        prev = st;
      }

      if (
        ['ASSIGNED', 'RESPONDING', 'RESOLVED', 'UNABLE_TO_RESOLVE'].includes(
          d.s,
        )
      ) {
        const rule = await prisma.routingRule.findFirst({
          where: { categoryId: cat.id },
          orderBy: { sortOrder: 'asc' },
        });

        const status = {
          ASSIGNED: 'PENDING',
          RESPONDING: 'RESPONDING',
          RESOLVED: 'RESOLVED',
          UNABLE_TO_RESOLVE: 'UNABLE_TO_RESOLVE',
        }[d.s];

        await prisma.incidentAssignment.create({
          data: {
            incidentId: inc.id,
            teamId: rule.teamId,
            assignedById: admin.id,
            status,
            createdAt: new Date(created.getTime() + 60 * 60_000),
            respondedAt:
              status === 'PENDING'
                ? null
                : new Date(created.getTime() + 90 * 60_000),
            completedAt: ['RESOLVED', 'UNABLE_TO_RESOLVE'].includes(status)
              ? new Date(created.getTime() + 240 * 60_000)
              : null,
          },
        });
      }
    }
  }

  // Login details output
  console.log('\nDone. Demo accounts (all use the same password):');
  console.log('  admin@safecity.example       (Administrator)');
  console.log('  authority@safecity.example   (City Authority)');
  console.log('  resident@safecity.example    (Resident)');

  teams.forEach((t) =>
    console.log(`  ${t.email.padEnd(32)}(${t.name})`),
  );

  console.log(
    `\nPassword: ${PASSWORD}${
      generated ? '   <-- generated, shown only now. Save it.' : ''
    }`,
  );

  console.log(
    '\nChange or delete these accounts before any real deployment.\n',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
