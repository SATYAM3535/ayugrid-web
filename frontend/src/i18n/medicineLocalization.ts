import { LanguageCode } from './translations';

export interface LocalizedMedicineText {
  name: string;
  dosageForm: string;
  unit: string;
}

type MedicineTranslationEntry = Record<LanguageCode, LocalizedMedicineText>;

export const MEDICINE_LOCALIZATIONS: Record<string, MedicineTranslationEntry> = {
  'MED-01': {
    en: { name: 'Artemether-Lumefantrine', dosageForm: 'Tablet', unit: 'blister' },
    hi: { name: 'आर्टेमेथर-ल्यूमेफैंट्रीन', dosageForm: 'टैबलेट', unit: 'पत्ता' },
    kn: { name: 'ಆರ್ಟೆಮೆಥರ್-ಲುಮೆಫಾಂಟ್ರಿನ್', dosageForm: 'ಮಾತ್ರೆ', unit: 'ಸ್ಟ್ರಿಪ್' },
    or: { name: 'ଆର୍ଟେମେଥର୍-ଲ୍ୟୁମେଫାଣ୍ଟ୍ରିନ୍', dosageForm: 'ଟାବଲେଟ୍', unit: 'ପତା' },
    ta: { name: 'ஆர்ட்டிமீதர்-லுமிஃபாண்ட்ரின்', dosageForm: 'மாத்திரை', unit: 'அட்டை' },
    te: { name: 'ఆర్టెమెథర్-లుమెఫాంట్రిన్', dosageForm: 'టాబ్లెట్', unit: 'స్ట్రిప్' },
    mr: { name: 'आर्टेमेथर-ल्युमेफँट्रीन', dosageForm: 'गोळी', unit: 'पत्ता' },
    bn: { name: 'আর্টেমেথার-লুমেফ্যান্ট্রিন', dosageForm: 'ট্যাবলেট', unit: 'স্ট্রিপ' },
    gu: { name: 'આર્ટેમેથર-લ્યુમેફેન્ટ્રિન', dosageForm: 'ગોળી', unit: 'પત્તું' },
    ml: { name: 'ആർട്ടെമെതർ-ലുമെഫാൻട്രിൻ', dosageForm: 'ഗുളിക', unit: 'സ്ട്രിപ്പ്' },
    pa: { name: 'ਆਰਟੇਮੇਥਰ-ਲਿਊਮੇਫੈਂਟਰੀਨ', dosageForm: 'ਗੋਲੀ', unit: 'ਪੱਤਾ' },
  },
  'MED-02': {
    en: { name: 'Paracetamol IV', dosageForm: 'IV Infusion', unit: 'vial' },
    hi: { name: 'पैरासिटामोल IV', dosageForm: 'IV इन्फ्यूजन', unit: 'शीशी' },
    kn: { name: 'ಪ್ಯಾರಸಿಟಮಾಲ್ IV', dosageForm: 'IV ಇನ್ಫ್ಯೂಷನ್', unit: 'ವಯಲ್' },
    or: { name: 'ପାରାସିଟାମଲ୍ IV', dosageForm: 'IV ଇନଫ୍ୟୁଜନ୍', unit: 'ଭାଏଲ୍' },
    ta: { name: 'பாராசிட்டமால் IV', dosageForm: 'IV உட்செலுத்து', unit: 'குப்பி' },
    te: { name: 'పారాసెటమాల్ IV', dosageForm: 'IV ఇన్ఫ్యూషన్', unit: 'వయల్' },
    mr: { name: 'पॅरासिटामॉल IV', dosageForm: 'IV इन्फ्युजन', unit: 'कुपी' },
    bn: { name: 'প্যারাসিটামল IV', dosageForm: 'IV ইনফিউশন', unit: 'ভায়াল' },
    gu: { name: 'પેરાસિટામોલ IV', dosageForm: 'IV ઇન્ફ્યુઝન', unit: 'શીશી' },
    ml: { name: 'പാരസെറ്റമോൾ IV', dosageForm: 'IV ഇൻഫ്യൂഷൻ', unit: 'വയൽ' },
    pa: { name: 'ਪੈਰਾਸੀਟਾਮੋਲ IV', dosageForm: 'IV ਇਨਫਿਊਜ਼ਨ', unit: 'ਸ਼ੀਸ਼ੀ' },
  },
  'MED-03': {
    en: { name: 'ORS Packets', dosageForm: 'Oral Powder', unit: 'sachet' },
    hi: { name: 'ORS पैकेट', dosageForm: 'ओरल पाउडर', unit: 'पैकेट' },
    kn: { name: 'ORS ಪ್ಯಾಕೆಟ್‌ಗಳು', dosageForm: 'ಮೌಖಿಕ ಪುಡಿ', unit: 'ಪ್ಯಾಕೆಟ್' },
    or: { name: 'ORS ପ୍ୟାକେଟ୍', dosageForm: 'ଓରାଲ୍ ପାଉଡର୍', unit: 'ପାଉଚ୍' },
    ta: { name: 'ORS பொட்டலம்', dosageForm: 'வாய்வழித் தூள்', unit: 'பாக்கெட்' },
    te: { name: 'ORS ప్యాకెట్లు', dosageForm: 'ఓరల్ పౌడర్', unit: 'సాచెట్' },
    mr: { name: 'ORS पाकिटे', dosageForm: 'तोंडावाटे पावडर', unit: 'पाकीट' },
    bn: { name: 'ORS প্যাকেট', dosageForm: 'ওরাল পাউডার', unit: 'প্যাকেট' },
    gu: { name: 'ORS પેકેટ', dosageForm: 'ઓરલ પાવડર', unit: 'પેકેટ' },
    ml: { name: 'ORS പാക്കറ്റ്', dosageForm: 'ഓറൽ പൗഡർ', unit: 'പാക്കറ്റ്' },
    pa: { name: 'ORS ਪੈਕੇਟ', dosageForm: 'ਓਰਲ ਪਾਊਡਰ', unit: 'ਪੈਕਟ' },
  },
  'MED-04': {
    en: { name: 'Oxytocin Injection', dosageForm: 'Ampoule', unit: 'ampoule' },
    hi: { name: 'ऑक्सीटोसिन इंजेक्शन', dosageForm: 'एम्प्यूल', unit: 'एम्प्यूल' },
    kn: { name: 'ಆಕ್ಸಿಟೋಸಿನ್ ಇಂಜೆಕ್ಷನ್', dosageForm: 'ಆಂಪ್ಯೂಲ್', unit: 'ಆಂಪ್ಯೂಲ್' },
    or: { name: 'ଅକ୍ସିଟୋସିନ୍ ଇଞ୍ଜେକ୍ସନ୍', dosageForm: 'ଆମ୍ପୁଲ୍', unit: 'ଆମ୍ପୁଲ୍' },
    ta: { name: 'ஆக்ஸிடோசின் ஊசி', dosageForm: 'ஆம்பூல்', unit: 'ஆம்பூல்' },
    te: { name: 'ఆక్సిటోసిన్ ఇంజెక్షన్', dosageForm: 'ఆంప్యూల్', unit: 'ఆంప్యూల్' },
    mr: { name: 'ऑक्सिटोसिन इंजेक्शन', dosageForm: 'अँप्यूल', unit: 'अँप्यूल' },
    bn: { name: 'অক্সিটোসিন ইনজেকশন', dosageForm: 'অ্যাম্পুল', unit: 'অ্যাম্পুল' },
    gu: { name: 'ઓક્સિટોસિન ઇન્જેક્શન', dosageForm: 'એમ્પ્યુલ', unit: 'એમ્પ્યુલ' },
    ml: { name: 'ഓക്സിടോസിൻ ഇഞ്ചക്ഷൻ', dosageForm: 'ആംപ്യൂൾ', unit: 'ആംപ്യൂൾ' },
    pa: { name: 'ਆਕਸੀਟੋਸਿਨ ਟੀਕਾ', dosageForm: 'ਐਂਪਿਊਲ', unit: 'ਐਂਪਿਊਲ' },
  },
  'MED-05': {
    en: { name: 'Insulin Human', dosageForm: 'Injectable Vial', unit: 'vial' },
    hi: { name: 'ह्यूमन इंसुलिन', dosageForm: 'इंजेक्शन शीशी', unit: 'शीशी' },
    kn: { name: 'ಹ್ಯೂಮನ್ ಇನ್ಸುಲಿನ್', dosageForm: 'ಇಂಜೆಕ್ಷನ್ ವಯಲ್', unit: 'ವಯಲ್' },
    or: { name: 'ହ୍ୟୁମାନ୍ ଇନସୁଲିନ୍', dosageForm: 'ଇଞ୍ଜେକ୍ସନ୍ ଭାଏଲ୍', unit: 'ଭାଏଲ୍' },
    ta: { name: 'மனித இன்சுலின்', dosageForm: 'ஊசி குப்பி', unit: 'குப்பி' },
    te: { name: 'హ్యూమన్ ఇన్సులిన్', dosageForm: 'ఇంజెక్షన్ వయల్', unit: 'వయల్' },
    mr: { name: 'ह्युमन इन्सुलिन', dosageForm: 'इंजेक्शन कुपी', unit: 'कुपी' },
    bn: { name: 'হিউম্যান ইনসুলিন', dosageForm: 'ইনজেকশন ভায়াল', unit: 'ভায়াল' },
    gu: { name: 'હ્યુમન ઇન્સ્યુલિન', dosageForm: 'ઇન્જેક્શન શીશી', unit: 'શીશી' },
    ml: { name: 'ഹ്യൂമൻ ഇൻസുലിൻ', dosageForm: 'ഇഞ്ചക്ഷൻ വയൽ', unit: 'വയൽ' },
    pa: { name: 'ਹਿਊਮਨ ਇਨਸੁਲਿਨ', dosageForm: 'ਟੀਕੇ ਦੀ ਸ਼ੀਸ਼ੀ', unit: 'ਸ਼ੀਸ਼ੀ' },
  },
  'MED-06': {
    en: { name: 'Ceftriaxone 1g', dosageForm: 'Dry Powder Vial', unit: 'vial' },
    hi: { name: 'सेफ्ट्रियाक्सोन 1g', dosageForm: 'ड्राई पाउडर शीशी', unit: 'शीशी' },
    kn: { name: 'ಸೆಫ್ಟ್ರಿಯಾಕ್ಸೋನ್ 1g', dosageForm: 'ಡ್ರೈ ಪೌಡರ್ ವಯಲ್', unit: 'ವಯಲ್' },
    or: { name: 'ସେଫଟ୍ରିଆକ୍ସୋନ୍ 1g', dosageForm: 'ଡ୍ରାଏ ପାଉଡର୍ ଭାଏଲ୍', unit: 'ଭାଏଲ୍' },
    ta: { name: 'செஃப்ட்ரியாக்சோன் 1g', dosageForm: 'உலர் தூள் குப்பி', unit: 'குப்பி' },
    te: { name: 'సెఫ్ట్రియాక్సోన్ 1g', dosageForm: 'డ్రై పౌడర్ వయల్', unit: 'వయల్' },
    mr: { name: 'सेफ्ट्रियाक्सोन 1g', dosageForm: 'ड्राय पावडर कुपी', unit: 'कुपी' },
    bn: { name: 'সেফট্রিয়াক্সোন 1g', dosageForm: 'ড্রাই পাউডার ভায়াল', unit: 'ভায়াল' },
    gu: { name: 'સેફ્ટ્રિયાક્સોન 1g', dosageForm: 'ડ્રાય પાવડર શીશી', unit: 'શીશી' },
    ml: { name: 'സെഫ്ട്രിയാക്സോൺ 1g', dosageForm: 'ഡ്രൈ പൗഡർ വയൽ', unit: 'വയൽ' },
    pa: { name: 'ਸੇਫਟਰੀਆਕਸੋਨ 1g', dosageForm: 'ਡਰਾਈ ਪਾਊਡਰ ਸ਼ੀਸ਼ੀ', unit: 'ਸ਼ੀਸ਼ੀ' },
  },
  'MED-07': {
    en: { name: 'Amoxicillin 500mg', dosageForm: 'Capsule', unit: 'capsule' },
    hi: { name: 'एमोक्सिसिलिन 500mg', dosageForm: 'कैप्सूल', unit: 'कैप्सूल' },
    kn: { name: 'ಅಮೋಕ್ಸಿಸಿಲಿನ್ 500mg', dosageForm: 'ಕ್ಯಾಪ್ಸೂಲ್', unit: 'ಕ್ಯಾಪ್ಸೂಲ್' },
    or: { name: 'ଆମୋକ୍ସିସିଲିନ୍ 500mg', dosageForm: 'କ୍ୟାପସୁଲ୍', unit: 'କ୍ୟାପସୁଲ୍' },
    ta: { name: 'அமாக்சிசிலின் 500mg', dosageForm: 'கேப்சூல்', unit: 'கேப்சூல்' },
    te: { name: 'అమోక్సిసిలిన్ 500mg', dosageForm: 'క్యాప్సూల్', unit: 'క్యాప్సూల్' },
    mr: { name: 'अमोक्सिसिलिन 500mg', dosageForm: 'कॅप्सूल', unit: 'कॅप्सूल' },
    bn: { name: 'অ্যামোক্সিসিলিন 500mg', dosageForm: 'ক্যাপসুল', unit: 'ক্যাপসুল' },
    gu: { name: 'એમોક્સિસિલિન 500mg', dosageForm: 'કેપ્સ્યુલ', unit: 'કેપ્સ્યુલ' },
    ml: { name: 'അമോക്സിസിലിൻ 500mg', dosageForm: 'ക്യാപ്‌സ്യൂൾ', unit: 'ക്യാപ്‌സ്യൂൾ' },
    pa: { name: 'ਅਮੋਕਸੀਸਿਲਿਨ 500mg', dosageForm: 'ਕੈਪਸੂਲ', unit: 'ਕੈਪਸੂਲ' },
  },
  'MED-08': {
    en: { name: 'Ringers Lactate', dosageForm: 'IV Fluid Bag', unit: 'bag' },
    hi: { name: 'रिंगर्स लैक्टेट', dosageForm: 'IV फ्लूइड बैग', unit: 'बैग' },
    kn: { name: 'ರಿಂಗರ್ಸ್ ಲ್ಯಾಕ್ಟೇಟ್', dosageForm: 'IV ದ್ರವ ಬ್ಯಾಗ್', unit: 'ಬ್ಯಾಗ್' },
    or: { name: 'ରିଙ୍ଗର୍ସ ଲାକ୍ଟେଟ୍', dosageForm: 'IV ଫ୍ଲୁଇଡ୍ ବ୍ୟାଗ୍', unit: 'ବ୍ୟାଗ୍' },
    ta: { name: 'ரிங்கர்ஸ் லாக்டேட்', dosageForm: 'IV திரவப் பை', unit: 'பை' },
    te: { name: 'రింగర్స్ లాక్టేట్', dosageForm: 'IV ఫ్లూయిడ్ బ్యాగ్', unit: 'బ్యాగ్' },
    mr: { name: 'रिंगर्स लॅक्टेट', dosageForm: 'IV फ्लुइड बॅग', unit: 'बॅग' },
    bn: { name: 'রিঙ্গার্স ল্যাকটেট', dosageForm: 'IV ফ্লুইড ব্যাগ', unit: 'ব্যাগ' },
    gu: { name: 'રિંગર્સ લેક્ટેટ', dosageForm: 'IV ફ્લુઇડ બેગ', unit: 'બેગ' },
    ml: { name: 'റിംഗേഴ്സ് ലാക്റ്റേറ്റ്', dosageForm: 'IV ഫ്ലൂയിഡ് ബാഗ്', unit: 'ബാഗ്' },
    pa: { name: 'ਰਿੰਗਰਜ਼ ਲੈਕਟੇਟ', dosageForm: 'IV ਤਰਲ ਬੈਗ', unit: 'ਬੈਗ' },
  },
  'MED-09': {
    en: { name: 'Dengue NS1 Antigen Kits', dosageForm: 'Diagnostic Kit', unit: 'kit' },
    hi: { name: 'डेंगू NS1 एंटीजन किट', dosageForm: 'डायग्नोस्टिक किट', unit: 'किट' },
    kn: { name: 'ಡೆಂಗ್ಯೂ NS1 ಆಂಟಿಜೆನ್ ಕಿಟ್', dosageForm: 'ರೋಗನಿರ್ಣಯ ಕಿಟ್', unit: 'ಕಿಟ್' },
    or: { name: 'ଡେଙ୍ଗୁ NS1 ଆଣ୍ଟିଜେନ୍ କିଟ୍', dosageForm: 'ଡାଇଗ୍ନୋଷ୍ଟିକ୍ କିଟ୍', unit: 'କିଟ୍' },
    ta: { name: 'டெங்கு NS1 ஆன்டிஜென் கிட்', dosageForm: 'பரிசோதனை கிட்', unit: 'கிட்' },
    te: { name: 'డెంగ్యూ NS1 యాంటిజెన్ కిట్', dosageForm: 'డయాగ్నస్టిక్ కిట్', unit: 'కిట్' },
    mr: { name: 'डेंग्यू NS1 अँटीजेन किट', dosageForm: 'निदान किट', unit: 'किट' },
    bn: { name: 'ডেঙ্গু NS1 অ্যান্টিজেন কিট', dosageForm: 'ডায়াগনস্টিক কিট', unit: 'কিট' },
    gu: { name: 'ડેન્ગ્યુ NS1 એન્ટિજન કિટ', dosageForm: 'ડાયગ્નોસ્ટિક કિટ', unit: 'કિટ' },
    ml: { name: 'ഡെങ്കി NS1 ആന്റിജൻ കിറ്റ്', dosageForm: 'ഡയഗ്നോസ്റ്റിക് കിറ്റ്', unit: 'കിറ്റ്' },
    pa: { name: 'ਡੇਂਗੂ NS1 ਐਂਟੀਜਨ ਕਿੱਟ', dosageForm: 'ਜਾਂਚ ਕਿੱਟ', unit: 'ਕਿੱਟ' },
  },
  'MED-10': {
    en: { name: 'Tetanus Toxoid', dosageForm: 'Injectable Vial', unit: 'dose' },
    hi: { name: 'टिटनेस टॉक्सॉइड', dosageForm: 'इंजेक्शन शीशी', unit: 'खुराक' },
    kn: { name: 'ಟಿಟಾನಸ್ ಟಾಕ್ಸಾಯ್ಡ್', dosageForm: 'ಇಂಜೆಕ್ಷನ್ ವಯಲ್', unit: 'ಡೋಸ್' },
    or: { name: 'ଟିଟାନସ୍ ଟକ୍ସଏଡ୍', dosageForm: 'ଇଞ୍ଜେକ୍ସନ୍ ଭାଏଲ୍', unit: 'ଡୋଜ୍' },
    ta: { name: 'டெட்டனஸ் டாக்சாய்டு', dosageForm: 'ஊசி குப்பி', unit: 'டோஸ்' },
    te: { name: 'టెటనస్ టాక్సాయిడ్', dosageForm: 'ఇంజెక్షన్ వయల్', unit: 'డోస్' },
    mr: { name: 'टिटॅनस टॉक्सॉइड', dosageForm: 'इंजेक्शन कुपी', unit: 'डोस' },
    bn: { name: 'টিটেনাস টক্সয়েড', dosageForm: 'ইনজেকশন ভায়াল', unit: 'ডোজ' },
    gu: { name: 'ટિટાનસ ટોક્સોઇડ', dosageForm: 'ઇન્જેક્શન શીશી', unit: 'ડોઝ' },
    ml: { name: 'ടെറ്റനസ് ടോക്സോയ്ഡ്', dosageForm: 'ഇഞ്ചക്ഷൻ വയൽ', unit: 'ഡോസ്' },
    pa: { name: 'ਟੈਟਨਸ ਟੌਕਸੋਇਡ', dosageForm: 'ਟੀਕੇ ਦੀ ਸ਼ੀਸ਼ੀ', unit: 'ਖੁਰਾਕ' },
  },
  'MED-11': {
    en: { name: 'Metformin 500mg', dosageForm: 'Tablet', unit: 'tablet' },
    hi: { name: 'मेटफॉर्मिन 500mg', dosageForm: 'टैबलेट', unit: 'टैबलेट' },
    kn: { name: 'ಮೆಟ್‌ಫಾರ್ಮಿನ್ 500mg', dosageForm: 'ಮಾತ್ರೆ', unit: 'ಮಾತ್ರೆ' },
    or: { name: 'ମେଟଫର୍ମିନ୍ 500mg', dosageForm: 'ଟାବଲେଟ୍', unit: 'ଟାବଲେଟ୍' },
    ta: { name: 'மெட்ஃபார்மின் 500mg', dosageForm: 'மாத்திரை', unit: 'மாத்திரை' },
    te: { name: 'మెట్‌ఫార్మిన్ 500mg', dosageForm: 'టాబ్లెట్', unit: 'టాబ్లెట్' },
    mr: { name: 'मेटफॉर्मिन 500mg', dosageForm: 'गोळी', unit: 'गोळी' },
    bn: { name: 'মেটফর্মিন 500mg', dosageForm: 'ট্যাবলেট', unit: 'ট্যাবলেট' },
    gu: { name: 'મેટફોર્મિન 500mg', dosageForm: 'ગોળી', unit: 'ગોળી' },
    ml: { name: 'മെറ്റ്ഫോർമിൻ 500mg', dosageForm: 'ഗുളിക', unit: 'ഗുളിക' },
    pa: { name: 'ਮੈਟਫੋਰਮਿਨ 500mg', dosageForm: 'ਗੋਲੀ', unit: 'ਗੋਲੀ' },
  },
  'MED-12': {
    en: { name: 'Adrenaline Bitartrate', dosageForm: 'Ampoule', unit: 'ampoule' },
    hi: { name: 'एड्रेनालिन बिटार्ट्रेट', dosageForm: 'एम्प्यूल', unit: 'एम्प्यूल' },
    kn: { name: 'ಅಡ್ರಿನಾಲಿನ್ ಬಿಟಾರ್ಟ್ರೇಟ್', dosageForm: 'ಆಂಪ್ಯೂಲ್', unit: 'ಆಂಪ್ಯೂಲ್' },
    or: { name: 'ଆଡ୍ରେନାଲିନ୍ ବିଟାର୍ଟ୍ରେଟ୍', dosageForm: 'ଆମ୍ପୁଲ୍', unit: 'ଆମ୍ପୁଲ୍' },
    ta: { name: 'அட்ரினலின் பிடார்ட்ரேட்', dosageForm: 'ஆம்பூல்', unit: 'ஆம்பூல்' },
    te: { name: 'అడ్రినలిన్ బిటార్ట్రేట్', dosageForm: 'ఆంప్యూల్', unit: 'ఆంప్యూల్' },
    mr: { name: 'अ‍ॅड्रेनालिन बिटार्ट्रेट', dosageForm: 'अँप्यूल', unit: 'अँप्यूल' },
    bn: { name: 'অ্যাড্রেনালিন বিটারট্রেট', dosageForm: 'অ্যাম্পুল', unit: 'অ্যাম্পুল' },
    gu: { name: 'એડ્રેનાલિન બિટાર્ટ્રેટ', dosageForm: 'એમ્પ્યુલ', unit: 'એમ્પ્યુલ' },
    ml: { name: 'അഡ്രിനാലിൻ ബിറ്റാർട്രേറ്റ്', dosageForm: 'ആംപ്യൂൾ', unit: 'ആംപ്യൂൾ' },
    pa: { name: 'ਐਡਰੇਨਾਲੀਨ ਬਿਟਾਰਟਰੇਟ', dosageForm: 'ਐਂਪਿਊਲ', unit: 'ਐਂਪਿਊਲ' },
  },
};

export function getLocalizedMedicine(
  med: {
    medicineId: string;
    name: string;
    dosageForm?: string;
    unit?: string;
  },
  lang: LanguageCode,
): LocalizedMedicineText {
  let entry: MedicineTranslationEntry | undefined =
    MEDICINE_LOCALIZATIONS[med.medicineId];
  if (!entry && med.name) {
    const targetName = med.name.trim().toLowerCase();
    entry = Object.values(MEDICINE_LOCALIZATIONS).find(
      (e) => e.en.name.toLowerCase() === targetName,
    );
  }
  if (entry && entry[lang]) {
    return entry[lang];
  }
  return {
    name: entry?.en.name ?? med.name,
    dosageForm: entry?.en.dosageForm ?? med.dosageForm ?? 'Unit',
    unit: entry?.en.unit ?? med.unit ?? 'unit',
  };
}

export function getLocalizedMedicineById(
  medicineId: string,
  fallbackName: string,
  lang: LanguageCode,
  fallbackUnit = 'unit',
  fallbackForm = 'Unit',
): LocalizedMedicineText {
  return getLocalizedMedicine(
    {
      medicineId,
      name: fallbackName,
      dosageForm: fallbackForm,
      unit: fallbackUnit,
    },
    lang,
  );
}
