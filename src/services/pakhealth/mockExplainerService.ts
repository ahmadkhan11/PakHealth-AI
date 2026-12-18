import type { ExplainContext, ExplainTopic } from 'src/types/pakhealth';
import { delay } from './delay';

export async function explainInRomanUrdu(topic: ExplainTopic, context: ExplainContext = {}) {
  await delay(350);
  const prev = context.prev ?? '7.2';
  const current = context.current ?? '8.4';
  const medicine = context.medicine ?? 'nayi dawai';
  const diagnosis = context.diagnosis ?? 'yeh masla';
  const warning = context.warning ?? 'ek safety note';

  const lines: Record<ExplainTopic, string> = {
    hba1c: `Apki sugar ki report pehle ${prev} thi aur ab ${current} ho gayi hai. Iska matlab hai ke blood sugar pehle se zyada hai. Apne doctor se follow-up zaroor karein.`,
    penicillin: 'Apko penicillin se allergy hai. Amoxicillin bhi isi group ki dawai hai. Demo mein yeh serious alert hai. Nayi antibiotic shuru karne se pehle doctor se confirm karein.',
    metformin: 'Metformin sugar control karne ki dawai hai. Isey doctor ke bataye waqt pe lain. Agar ulti, kamzori ya saans ka masla ho to clinic ko batayein. Yeh explanation demo ke liye hai.',
    dialysis: 'Dialysis ka matlab hai ke machine guzron se khoon saaf karti hai jab kidney khud poora kaam na kar saken. Apna session miss na karein aur fluid ki hidayat follow karein.',
    hypertension: 'Blood pressure bar bar high rehna hypertension kehlata hai. Namak kam karein aur dawai roz lain. Sir dard ya seena dard ho to foran doctor ko dikhayein.',
    kidney: 'Kidney ki bimari mein kuch painkiller nuksan kar sakti hain. Ibuprofen jaisi dawai baghair poochay na lain. Yeh sirf demo warning hai.',
    cardiac: 'Dil ki condition active hai. Seena dabdaba, saans phoolna ya behoshi ho to emergency madad lain. Yeh note ilaj ka plan nahi hai.',
    'follow-up': 'Agli appointment miss na karein. Reports aur purani dawai sath le jayein. Koi naya masla ho to doctor ko shuru mein bata dein.',
    warning: `System ne ${warning} dikhaya hai. Yeh asli medical advice nahi. Iska matlab hai chart dobara dekhna chahiye. Ghar par dawai khud se band ya shuru na karein.`,
    diagnosis: `${diagnosis} ka matlab yeh nahi ke aap khud ilaj chunein. Yeh record doctor ke notes ka simple urdu style explanation hai. Asal faisla apke doctor ka hai.`,
    lab: `Lab report mein ${current} result dummy data se aaya hai. Range se bahar hone ka matlab sirf itna hai ke doctor se report discuss karein.`,
    medicine: `${medicine} demo chart ki dawai hai. Dose, waqt aur din wohi rakhein jo prescription par likhe hon. Do dawai ek sath milane se pehle pooch lain.`,
  };

  return lines[topic];
}
