// Пациенты лежат в папке cases, по файлу на отделение и по строке на болезнь.
// id не меняйте: по нему хранится прогресс игроков и сервер проверяет ответы.
import cardio from './cases/cardio.js';
import neuro from './cases/neuro.js';
import infect from './cases/infect.js';
import surgery from './cases/surgery.js';
import uro from './cases/uro.js';
import endo from './cases/endo.js';

export const CASES = Object.entries({ cardio, neuro, infect, surgery, uro, endo }).flatMap(([dept, text]) =>
  text.trim().split('\n').map((line) => {
    const [id, urgent, sex, age, complaint, vitals, dx, why, about, tests, care] = line.split('|');
    return {
      id, dept, urgent: urgent === '1', sex, age: +age, complaint, vitals, dx, why, about, tests, care,
      fever: parseFloat((vitals.match(/t (\d+,\d)/)?.[1] ?? '0').replace(',', '.')) >= 38,
    };
  }));
export const BY_ID = Object.fromEntries(CASES.map((c) => [c.id, c]));
