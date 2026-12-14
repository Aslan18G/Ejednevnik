export interface GymExerciseOption {
  name: string
  sets?: string
  reps?: string
}

export interface GymExerciseGroup {
  id: string
  label: string
  exercises: GymExerciseOption[]
}

export const GYM_EXERCISE_GROUPS: GymExerciseGroup[] = [
  {
    id: 'chest',
    label: 'Грудь',
    exercises: [
      { name: 'Жим лёжа', sets: '4', reps: '8' },
      { name: 'Жим гантелей лёжа', sets: '3', reps: '10' },
      { name: 'Жим в тренажёре', sets: '3', reps: '12' },
      { name: 'Разводка гантелей лёжа', sets: '3', reps: '12' },
      { name: 'Сведения в кроссовере', sets: '3', reps: '15' },
      { name: 'Отжимания на брусьях', sets: '3', reps: '10' },
      { name: 'Отжимания от пола', sets: '3', reps: '15' },
    ],
  },
  {
    id: 'back',
    label: 'Спина',
    exercises: [
      { name: 'Становая тяга', sets: '4', reps: '6' },
      { name: 'Тяга штанги в наклоне', sets: '4', reps: '8' },
      { name: 'Тяга гантели одной рукой', sets: '3', reps: '10' },
      { name: 'Верхняя тяга блока', sets: '3', reps: '10' },
      { name: 'Нижняя тяга блока', sets: '3', reps: '10' },
      { name: 'Подтягивания', sets: '3', reps: '8' },
      { name: 'Гиперэкстензия', sets: '3', reps: '15' },
    ],
  },
  {
    id: 'legs',
    label: 'Ноги',
    exercises: [
      { name: 'Приседания со штангой', sets: '4', reps: '8' },
      { name: 'Приседания в Смите', sets: '3', reps: '10' },
      { name: 'Жим ногами', sets: '4', reps: '10' },
      { name: 'Румынская тяга', sets: '4', reps: '8' },
      { name: 'Выпады с гантелями', sets: '3', reps: '10' },
      { name: 'Разгибание ног в тренажёре', sets: '3', reps: '12' },
      { name: 'Сгибание ног в тренажёре', sets: '3', reps: '12' },
      { name: 'Подъёмы на икры', sets: '4', reps: '15' },
    ],
  },
  {
    id: 'shoulders',
    label: 'Плечи',
    exercises: [
      { name: 'Жим штанги стоя', sets: '4', reps: '8' },
      { name: 'Жим гантелей сидя', sets: '3', reps: '10' },
      { name: 'Махи гантелями в стороны', sets: '3', reps: '12' },
      { name: 'Тяга к подбородку', sets: '3', reps: '12' },
      { name: 'Задняя дельта в тренажёре', sets: '3', reps: '12' },
      { name: 'Шраги с гантелями', sets: '3', reps: '12' },
    ],
  },
  {
    id: 'arms',
    label: 'Руки',
    exercises: [
      { name: 'Подъём штанги на бицепс', sets: '3', reps: '10' },
      { name: 'Сгибания с гантелями', sets: '3', reps: '12' },
      { name: 'Молотковые сгибания', sets: '3', reps: '12' },
      { name: 'Французский жим', sets: '3', reps: '10' },
      { name: 'Разгибание на трицепс на блоке', sets: '3', reps: '12' },
      { name: 'Жим узким хватом', sets: '4', reps: '8' },
    ],
  },
  {
    id: 'core',
    label: 'Пресс и кор',
    exercises: [
      { name: 'Планка', sets: '3', reps: '40 сек' },
      { name: 'Скручивания', sets: '3', reps: '15' },
      { name: 'Подъём ног в висе', sets: '3', reps: '12' },
      { name: 'Велосипед', sets: '3', reps: '20' },
      { name: 'Русские скручивания', sets: '3', reps: '15' },
      { name: 'Пресс в тренажёре', sets: '3', reps: '15' },
    ],
  },
  {
    id: 'cardio',
    label: 'Кардио',
    exercises: [
      { name: 'Беговая дорожка', sets: '1', reps: '20 мин' },
      { name: 'Эллиптический тренажёр', sets: '1', reps: '20 мин' },
      { name: 'Гребной тренажёр', sets: '1', reps: '15 мин' },
      { name: 'Велотренажёр', sets: '1', reps: '20 мин' },
      { name: 'Скакалка', sets: '3', reps: '2 мин' },
      { name: 'Бёрпи', sets: '3', reps: '10' },
      { name: 'Трастеры', sets: '3', reps: '12' },
    ],
  },
  {
    id: 'swimming',
    label: 'Плавание',
    exercises: [
      { name: 'Разминка в воде', sets: '1', reps: '5 мин' },
      { name: 'Плавание кролем', sets: '4', reps: '50 м' },
      { name: 'Плавание брассом', sets: '4', reps: '50 м' },
      { name: 'Плавание на спине', sets: '4', reps: '50 м' },
      { name: 'Баттерфляй', sets: '3', reps: '25 м' },
      { name: 'Работа с доской', sets: '4', reps: '50 м' },
      { name: 'Плавание с лопатками', sets: '4', reps: '50 м' },
      { name: 'Плавание с ластами', sets: '4', reps: '50 м' },
      { name: 'Дыхательные упражнения в воде', sets: '3', reps: '30 сек' },
      { name: 'Аквааэробика', sets: '1', reps: '30 мин' },
      { name: 'Заминка в воде', sets: '1', reps: '5 мин' },
    ],
  },
  {
    id: 'stretching',
    label: 'Растяжка',
    exercises: [
      { name: 'Наклон вперёд стоя', sets: '3', reps: '30 сек' },
      { name: 'Растяжка квадрицепса', sets: '3', reps: '30 сек' },
      { name: 'Растяжка плеч', sets: '3', reps: '30 сек' },
      { name: 'Кошка-корова', sets: '3', reps: '10' },
      { name: 'Скручивание лёжа', sets: '3', reps: '30 сек' },
      { name: 'Растяжка ягодиц', sets: '3', reps: '30 сек' },
    ],
  },
]
