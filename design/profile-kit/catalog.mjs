// Keep ids stable. Only this catalog knows the file layout and layer anchors.
const entries = (ids, labels) => {
  const keys = ids.split(' ');
  const names = labels.split('|');
  if (keys.length !== names.length || new Set(keys).size !== keys.length) throw Error(ids);
  return Object.fromEntries(keys.map((key, i) => [key, names[i]]));
};

export const legacy = entries(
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

export const background={lake:'Гірське озеро',peaks:'Гірський хребет',coast:'Морська затока',river:'Долина ріки',forest:'Лісові схили',hills:'Пагорби',
  dunes:'Піски Синаю',oasis:'Оаза',city:'Місто на горі',gorge:'Ущелина',vineyard:'Виноградник',cedars:'Ліванські кедри',
  portico:'Колонада',terraces:'Тераси',islands:'Острови',gate:'Міська брама',falls:'Водоспад',road:'Дорога в Емаус'};
export const sky={sunrise:'Світанок',lagoon:'Блакитна далечінь',dusk:'Вечір',night:'Місячна ніч',violet:'Бузкові сутінки',polar:'Полярна ніч',apricot:'Абрикосовий ранок',indigo:'Індиго',sage:'Оливковий гай',coral:'Кораловий захід'};
export const air={clear:'Чисте небо',clouds:'Хмари',stars:'Зорі',aurora:'Сяйво'};
export const event={quiet:'Тиша',solo:'Один ангел',choir:'Три ангели',open:'Відкрите небо'};
export const choices={background,sky,air,event,traveler,frame,badge};
const looks={
  lake:['Тиша над озером','lake','polar','aurora','quiet','pilgrim','jade-orbit','lamp'],
  sunrise:['Перший світанок','hills','sunrise','clouds','quiet','weaver','rose-orbit','sheaf'],
  harbor:['Бухта Йони','coast','lagoon','clouds','quiet','sailor','jade-rays','fish'],
  aurora:['Під сяйвом','peaks','polar','aurora','solo','cartographer','gold-crown','compass'],
  river:['Вечір у долині','river','dusk','clear','quiet','guide','gold-laurel','dove'],
  desert:['Зоряна ніч','forest','night','stars','quiet','elder','rose-rays','fire'],
  peaks:['Над вершинами','peaks','violet','stars','choir','keeper','iris-crown','lilies'],
  deck:['Тиха гавань','coast','dusk','stars','solo','messenger','sky-rays','rope'],
  valley:['Світло над рікою','river','night','stars','open','seeker','iris-orbit','map'],
  open:['Відкрите небо','lake','polar','aurora','open','scholar','gold-crown','codex'],
};
export const examples={};
export const recipes={};
for(const [id,[name,...values]] of Object.entries(looks)){
  const recipe=Object.fromEntries(Object.keys(choices).map((slot,i)=>[slot,values[i]]));
  examples[id]=recipe;
  recipes[name]=recipe;
}
