export const situations = [
  {
    title: 'Монетка для мечты', category: 'save', icon: 'star',
    prompt: 'В какой отсек положишь 10 монет на самокат?',
    options: ['Коплю', 'Трачу', 'Помогаю'], correct: 0,
    explanation: 'В «Коплю» лежат монеты на твой самокат.',
    home: 'Найди свою цель в копилке и посмотри, сколько до неё осталось.',
  },
  {
    title: 'Покупка по плану', category: 'spend', icon: 'bag',
    prompt: 'Из какого отсека возьмёшь деньги на карандаши?',
    options: ['Коплю', 'Трачу', 'Помогаю'], correct: 1,
    explanation: 'На покупки берём деньги из «Трачу».',
    home: 'Перед следующей покупкой назови её цену и свой бюджет.',
  },
  {
    title: 'Корм для приюта', category: 'help', icon: 'heart',
    prompt: 'Из какого отсека возьмёшь деньги на корм для приюта?',
    options: ['Коплю', 'Трачу', 'Помогаю'], correct: 2,
    explanation: 'В «Помогаю» лежат деньги на добрые дела.',
    home: 'Придумайте ещё один способ помочь без денег.',
  },
  {
    title: 'Хватит ли на всё?', category: 'spend', icon: 'fruit',
    prompt: 'В «Трачу» 40 монет. Яблоко стоит 20, сок — 30. Хватит на обе покупки?',
    options: ['Да, останется 10', 'Не хватит 10', 'Хватит ровно'], correct: 1,
    explanation: 'Яблоко и сок стоят 50 монет. У тебя 40. Не хватает ещё 10.',
    home: 'Посчитай со взрослым стоимость двух вещей до покупки.',
  },
  {
    title: 'Мечта стала ближе', category: 'save', icon: 'coin',
    prompt: 'Книга стоит 100 монет. У тебя было 60, ты добавил 10. Сколько ещё нужно?',
    options: ['40 монет', '10 монет', '30 монет'], correct: 2,
    explanation: 'Теперь у тебя 70 монет. До 100 осталось 30.',
    home: 'Если положил настоящие монетки, запиши это действие в копилке.',
  },
  {
    title: 'Добро без покупки', category: 'help', icon: 'plant',
    prompt: 'Как помочь, если сейчас нет денег?',
    options: ['Полить клумбу со взрослым', 'Купить семена', 'Купить лейку'], correct: 0,
    explanation: 'Для полива достаточно взять лейку с водой.',
    home: 'Выбери небольшое доброе дело, которое тебе по силам.',
  },
];

const key = 'kopilka-practice-v1';
const fresh = () => ({ cursor: 0, round: [], mastered: [] });
let progress = fresh();
let storageAvailable = true;
function validIds(ids) {
  return Array.isArray(ids) && ids.length <= situations.length &&
    ids.every(id => Number.isInteger(id) && id >= 0 && id < situations.length) &&
    new Set(ids).size === ids.length;
}
try {
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  if (saved && Number.isInteger(saved.cursor) && saved.cursor >= 0 &&
      saved.cursor <= situations.length && validIds(saved.round) && validIds(saved.mastered) &&
      saved.round.every((id, index) => id === index && saved.mastered.includes(id)) &&
      saved.round.length >= saved.cursor && saved.round.length <= saved.cursor + 1) progress = saved;
} catch { storageAvailable = false; }

function persist() {
  try { localStorage.setItem(key, JSON.stringify(progress)); }
  catch { storageAvailable = false; }
}
export function practiceProgress() {
  return { ...progress, round: [...progress.round], mastered: [...progress.mastered], storageAvailable };
}
export function answerSituation(answer) {
  const { cursor, round, mastered } = progress;
  if (!situations[cursor] || round.includes(cursor)) return null;
  if (answer !== situations[cursor].correct) return false;
  round.push(cursor);
  if (!mastered.includes(cursor)) mastered.push(cursor);
  persist();
  return true;
}
export function nextSituation() {
  if (progress.round.includes(progress.cursor)) progress.cursor++;
  persist();
}
export function restartPractice() {
  progress = { ...fresh(), mastered: progress.mastered };
  persist();
}
export function resetPractice() {
  progress = fresh();
  persist();
}
