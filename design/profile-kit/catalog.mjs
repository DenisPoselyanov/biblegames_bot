// Keep ids stable. Only this catalog knows the file layout and layer anchors.
const entries = (ids, labels) => {
  const keys = ids.split(' ');
  const names = labels.split('|');
  if (keys.length !== names.length || new Set(keys).size !== keys.length) throw Error(ids);
  return Object.fromEntries(keys.map((key, i) => [key, names[i]]));
};

export const background = entries(
  'sunrise harbor aurora storm harvest garden canyon desert sinai river temple gates well columns star road cedars tomb deck pearl',
  'Світанок|Гавань|Небесна аврора|Буря|Жнива|Сад|Ущелина|Зоряна пустеля|Гора|Річка|Храм|Брама|Криниця|Колони|Вифлеємська зоря|Дорога|Кедри|Порожня гробниця|Палуба|Перлинне місто'
);
export const traveler = entries(
  'pilgrim sailor cartographer elder guide weaver seeker scholar keeper messenger',
  'Мандрівник|Мореплавець|Картограф|Старійшина|Провідник|Ткаля|Мандрівниця|Дослідниця|Берегиня|Вісниця'
);
export const gear = entries(
  'amber copper ice emerald amethyst backpack satchel blanket scroll book compass flask boots harp cloak map codex spyglass pouch lamp',
  'Бурштиновий ліхтар|Мідний ліхтар|Крижаний ліхтар|Смарагдовий ліхтар|Аметистовий ліхтар|Наплічник|Сумка|Покривало|Сувої|Розгорнута книга|Компас|Фляга|Чоботи|Арфа|Плащ|Мапа|Кодекс|Підзорна труба|Гаманець|Каганець'
);
export const decor = entries(
  'bread grapes fish figs olives olive cypress palm vine almond poppies lilies sheaf lavender fern sign fire jar chest cairn cat dove lamb fox hare bench milestone barrel rope nets',
  'Хліб|Виноград|Риба|Інжир|Оливки|Олива|Кипарис|Пальма|Виноградна лоза|Мигдаль|Маки|Лілії|Сніп пшениці|Лаванда|Папороть|Вказівник|Вогнище|Глечик|Скриня|Камені|Кіт|Голуб|Ягня|Лисиця|Заєць|Лава|Дорожній камінь|Бочка|Мотузка|Сіті'
);

export const lanterns = ['amber','copper','ice','emerald','amethyst'];
export const trees = ['olive','cypress','palm','vine','almond'];
export const colors = {
  gold:['Золото','#fff4b8','#f4ba55','#9a5327'],
  jade:['Нефрит','#dbffed','#53d9c1','#187076'],
  sky:['Небо','#e0fbff','#89c8ff','#3654a0'],
  iris:['Ірис','#f9eaff','#c594fc','#6c439a'],
  rose:['Троянда','#fff2e6','#ffa887','#ad475a'],
};
export const styles = { orbit:'Орбіта', rays:'Промені', laurel:'Лавр', crown:'Корона' };
export const frame = Object.fromEntries(Object.entries(colors).flatMap(([color,[name]]) =>
  Object.entries(styles).map(([id,style]) => [color+'-'+id, name+' · '+style])));
export const badge = { ...gear, ...decor };
export const choices = {
  background, traveler, gear: { ...gear, none: 'Без спорядження' },
  decor: { ...decor, none: 'Без декору' }, frame, badge,
};
export const looks = {
  'Перший світанок': ['sunrise','pilgrim','backpack','poppies','rose-orbit','backpack'],
  'Бухта Йони': ['harbor','sailor','amber','nets','jade-rays','fish'],
  'Під сяйвом': ['aurora','cartographer','ice','cat','gold-crown','compass'],
  'Після жнив': ['harvest','weaver','satchel','sheaf','gold-laurel','sheaf'],
  'Сад на світанку': ['garden','keeper','book','lamb','jade-laurel','lilies'],
  'Зоряна ніч': ['desert','elder','copper','fire','rose-rays','fire'],
  'Берег річки': ['river','guide','flask','palm','jade-orbit','dove'],
  'Тиха гавань': ['deck','messenger','spyglass','barrel','sky-rays','rope'],
  'Давня дорога': ['road','seeker','emerald','sign','iris-orbit','map'],
  'Біля храму': ['temple','scholar','amethyst','lilies','iris-crown','codex'],
};
export const recipes = Object.fromEntries(Object.entries(looks).map(([key, ids]) =>
  [key, Object.fromEntries(Object.keys(choices).map((slot,i)=>[slot,ids[i]]))]));
