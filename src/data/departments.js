export const DEPARTMENTS = {
  cardio: { name: 'Кардиология', color: '#ff4d64', icon: 'heart' },
  neuro: { name: 'Неврология', color: '#b27cff', icon: 'brain' },
  infect: { name: 'Инфекции', color: '#52e060', icon: 'virus' },
  surgery: { name: 'Хирургия', color: '#ffd23d', icon: 'scalpel' },
  uro: { name: 'Урология', color: '#45cfff', icon: 'kidney' },
  endo: { name: 'Эндокринология', color: '#ff9d4a', icon: 'drop' },
};
export const CORE = ['cardio', 'neuro', 'infect', 'surgery'];
export const ALL = Object.keys(DEPARTMENTS);
