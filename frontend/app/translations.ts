export const languages = {
  en: "English",
  ru: "Русский",
  kk: "Қазақша",
} as const;
export type Language = keyof typeof languages;
export function languageOf(value?: string): Language {
  return value === "ru" || value === "kk" ? value : "en";
}

// English is the API and display fallback for new catalogue entries.
const translations: Record<string, { ru: string; kk: string }> = {
  Language: {
    ru: "Язык",
    kk: "Тіл",
  },
  "Movie tickets in Almaty": {
    ru: "Билеты в кино в Алматы",
    kk: "Алматыдағы кино билеттері",
  },
  "Browse movies, check showtimes and preview the view from your seat in 3D.": {
    ru: "Выберите фильм, сеанс и место. Посмотрите в 3D, как будет виден экран.",
    kk: "Фильмді, сеансты және орынды таңдаңыз. Экранның қалай көрінетінін 3D режимінде тексеріңіз.",
  },
  Movies: {
    ru: "Афиша",
    kk: "Афиша",
  },
  Showtimes: {
    ru: "Расписание",
    kk: "Кесте",
  },
  Cinema: {
    ru: "Кинотеатр",
    kk: "Кинотеатр",
  },
  "On hold": {
    ru: "Бронь",
    kk: "Бронь",
  },
  Purchased: {
    ru: "Куплено",
    kk: "Сатып алынды",
  },
  Expired: {
    ru: "Срок истёк",
    kk: "Мерзімі өтті",
  },
  Cancelled: {
    ru: "Отменено",
    kk: "Бас тартылды",
  },
  Offline: {
    ru: "Нет связи",
    kk: "Байланыс жоқ",
  },
  "My tickets": {
    ru: "Мои билеты",
    kk: "Билеттерім",
  },
  "Orders made in this browser": {
    ru: "Заказы из этого браузера",
    kk: "Осы браузердегі тапсырыстар",
  },
  "Your holds and tickets will appear here.": {
    ru: "Здесь появятся ваши брони и билеты.",
    kk: "Броньдарыңыз бен билеттеріңіз осы жерде көрінеді.",
  },
  Almaty: {
    ru: "Алматы",
    kk: "Алматы",
  },
  Spotlight: {
    ru: "В центре внимания",
    kk: "Назарда",
  },
  "Get tickets": {
    ru: "Купить билет",
    kk: "Билет алу",
  },
  "Explore in 3D": {
    ru: "Зал в 3D",
    kk: "3D зал",
  },
  Show: {
    ru: "Показать",
    kk: "Көрсету",
  },
  "Previous movie": {
    ru: "Предыдущий фильм",
    kk: "Алдыңғы фильм",
  },
  "Next movie": {
    ru: "Следующий фильм",
    kk: "Келесі фильм",
  },
  "Now showing": {
    ru: "Сейчас в кино",
    kk: "Қазір кинода",
  },
  "Close search": {
    ru: "Закрыть поиск",
    kk: "Іздеуді жабу",
  },
  "Search movies": {
    ru: "Поиск фильма",
    kk: "Фильм іздеу",
  },
  Genre: {
    ru: "Жанр",
    kk: "Жанр",
  },
  "All genres": {
    ru: "Все жанры",
    kk: "Барлық жанрлар",
  },
  "Movie title": {
    ru: "Название фильма",
    kk: "Фильм атауы",
  },
  "See showtimes": {
    ru: "Выбрать сеанс",
    kk: "Сеанс таңдау",
  },
  "No movies match these filters.": {
    ru: "По этим фильтрам ничего не найдено.",
    kk: "Сүзгіге сай фильм табылмады.",
  },
  "Clear filters": {
    ru: "Сбросить фильтры",
    kk: "Сүзгілерді тазарту",
  },
  "No upcoming shows": {
    ru: "Нет предстоящих сеансов",
    kk: "Алдағы сеанстар жоқ",
  },
  "Showtimes temporarily unavailable": {
    ru: "Расписание временно недоступно",
    kk: "Сеанс кестесі уақытша қолжетімсіз",
  },
  Refresh: {
    ru: "Обновить",
    kk: "Жаңарту",
  },
  "Demo cinema · Simulated payment": {
    ru: "Учебный кинотеатр · Демооплата",
    kk: "Оқу кинотеатры · Сынақ төлемі",
  },
  Tickets: {
    ru: "Билеты",
    kk: "Билеттер",
  },
  Back: {
    ru: "Назад",
    kk: "Артқа",
  },
  Close: {
    ru: "Закрыть",
    kk: "Жабу",
  },
  "Choose a showtime": {
    ru: "Выберите сеанс",
    kk: "Сеансты таңдаңыз",
  },
  "No more shows": {
    ru: "Сеансы закончились",
    kk: "Сеанстар аяқталды",
  },
  "Our demo hall has 96 seats in eight rows. The 3D model is approximate. All showtimes use Almaty time.":
    {
      ru: "В демонстрационном зале 8 рядов и 96 мест. 3D-модель приблизительная. Время сеансов указано по Алматы.",
      kk: "Үлгі залда 8 қатар, 96 орын бар. 3D модель залды шамамен көрсетеді. Сеанстар Алматы уақытымен берілген.",
    },
  "Hold your seats for up to five minutes. Before you pay, check the view from your seat and switch seats if you like. Payment is simulated. You will not be charged.":
    {
      ru: "Бронь действует до пяти минут. До оплаты можно посмотреть на экран из своего кресла и поменять место. Оплата учебная, деньги не списываются.",
      kk: "Бронь бес минутқа дейін сақталады. Төлемге дейін экранның қалай көрінетінін тексеріп, орныңызды ауыстыра аласыз. Бұл сынақ төлемі, ақша алынбайды.",
    },
  Screen: {
    ru: "Экран",
    kk: "Экран",
  },
  Free: {
    ru: "Свободно",
    kk: "Бос",
  },
  Selected: {
    ru: "Выбрано",
    kk: "Таңдалды",
  },
  Taken: {
    ru: "Занято",
    kk: "Бос емес",
  },
  "Your hold": {
    ru: "Ваша бронь",
    kk: "Броныңыз",
  },
  "Booking confirmed": {
    ru: "Покупка подтверждена",
    kk: "Билет сатып алынды",
  },
  "Demo payment": {
    ru: "Демооплата",
    kk: "Сынақ төлемі",
  },
  "No charge": {
    ru: "Деньги не списаны",
    kk: "Ақша алынбады",
  },
  "Your tickets are on the way. You can also find them in My tickets.": {
    ru: "Готовим билеты. Они появятся здесь и в разделе «Мои билеты».",
    kk: "Билеттер дайындалып жатыр. Олар осында және «Билеттерім» бөлімінде көрінеді.",
  },
  "E-ticket": {
    ru: "Электронный билет",
    kk: "Электрондық билет",
  },
  "Your browser blocked order history. Keep this page open.": {
    ru: "Браузер запретил сохранение заказов. Оставьте страницу открытой.",
    kk: "Браузер тапсырысты сақтауға рұқсат бермеді. Бетті жаппаңыз.",
  },
  "Request failed. Check your booking.": {
    ru: "Не удалось выполнить запрос. Проверьте бронь.",
    kk: "Сұрау орындалмады. Броньды тексеріңіз.",
  },
  "Deselect the seat you want to replace first.": {
    ru: "Сначала снимите выделение с места, которое хотите заменить.",
    kk: "Алдымен ауыстырғыңыз келген орыннан белгіні алып тастаңыз.",
  },
  "Choose up to 10 seats.": {
    ru: "Можно выбрать до 10 мест.",
    kk: "10 орынға дейін таңдауға болады.",
  },
  Retry: {
    ru: "Повторить",
    kk: "Қайталау",
  },
  "Loading…": {
    ru: "Загружаем…",
    kk: "Жүктелуде…",
  },
  "Booking cancelled": {
    ru: "Бронь отменена",
    kk: "Бронь жойылды",
  },
  "Hold expired": {
    ru: "Срок брони истёк",
    kk: "Бронь мерзімі аяқталды",
  },
  "View from your seat": {
    ru: "Вид из кресла",
    kk: "Орыннан көрініс",
  },
  "Change seats": {
    ru: "Изменить места",
    kk: "Орын ауыстыру",
  },
  "Choose seats": {
    ru: "Выбор мест",
    kk: "Орын таңдау",
  },
  "Seat map": {
    ru: "Схема зала",
    kk: "Зал сызбасы",
  },
  "3D view": {
    ru: "Вид в 3D",
    kk: "3D көрініс",
  },
  "Someone took that seat. Please choose another.": {
    ru: "Место уже заняли. Выберите другое.",
    kk: "Бұл орын бос емес. Басқа орын таңдаңыз.",
  },
  "Remove unavailable seats": {
    ru: "Убрать занятые места",
    kk: "Бос емес орындарды алып тастау",
  },
  "Reconnecting to the hall…": {
    ru: "Восстанавливаем связь с залом…",
    kk: "Залмен байланыс қалпына келтірілуде…",
  },
  "New seats": {
    ru: "Новые места",
    kk: "Жаңа орындар",
  },
  "Your selection": {
    ru: "Ваш выбор",
    kk: "Таңдауыңыз",
  },
  "Select available seats on the map.": {
    ru: "Выберите свободные места на схеме.",
    kk: "Сызбадан бос орындарды таңдаңыз.",
  },
  Total: {
    ru: "Итого",
    kk: "Барлығы",
  },
  "Hold seats": {
    ru: "Забронировать",
    kk: "Броньдау",
  },
  "Per seat": {
    ru: "За место",
    kk: "Бір орын",
  },
  "You have up to five minutes to try the 3D view and pay.": {
    ru: "На 3D-обзор и оплату будет до пяти минут.",
    kk: "3D көріністі тексеріп, төлеуге бес минутқа дейін уақыт беріледі.",
  },
  "Save changes": {
    ru: "Сохранить замену",
    kk: "Сақтау",
  },
  "Keep original seats": {
    ru: "Оставить прежние",
    kk: "Бұрынғы орынды қалдыру",
  },
  "Choose the same number of seats. Your original seats stay on hold until you save.":
    {
      ru: "Выберите столько же мест. Прежняя бронь сохранится до замены.",
      kk: "Саны бірдей орын таңдаңыз. Өзгерісті сақтағанша бұрынғы бронь сақталады.",
    },
  "Pay · Demo": {
    ru: "Оплатить · Демо",
    kk: "Төлеу · Демо",
  },
  "Cancel hold": {
    ru: "Отменить бронь",
    kk: "Броньнан бас тарту",
  },
  "No charge. Seats are final after payment. Find your active hold in My tickets.":
    {
      ru: "Деньги не списываются. После оплаты сменить места нельзя. Бронь доступна в разделе «Мои билеты».",
      kk: "Ақша алынбайды. Төлемнен кейін орын ауыстыру мүмкін емес. Бронь «Билеттерім» бөлімінде сақталады.",
    },
  "Processing…": {
    ru: "Обрабатываем запрос…",
    kk: "Сұрау өңделуде…",
  },
  "Back to movies": {
    ru: "Вернуться к афише",
    kk: "Афишаға оралу",
  },
  "Hall view. Drag or use the arrow keys to look around": {
    ru: "Обзор зала. Вращайте мышью или стрелками",
    kk: "Залды шолу үшін тінтуірді не бағыттау пернелерін қолданыңыз",
  },
  "3D unavailable. Choose seats on the map.": {
    ru: "3D недоступен. Выберите места на схеме.",
    kk: "3D қолжетімсіз. Орындарды сызбадан таңдаңыз.",
  },
  "Loading the hall…": {
    ru: "Загружаем зал…",
    kk: "Зал жүктелуде…",
  },
  "Hall overview": {
    ru: "Общий вид",
    kk: "Залдың жалпы көрінісі",
  },
  "Reset camera": {
    ru: "Вернуть камеру",
    kk: "Бастапқы көрініске оралу",
  },
  "Drag to look around": {
    ru: "Перетащите для обзора",
    kk: "Шолу үшін сүйреңіз",
  },
  "Approximate model": {
    ru: "Модель приблизительная",
    kk: "Шамамен жасалған модель",
  },
  "You can hold up to 10 seats across all shows. Check My tickets.": {
    ru: "Можно удерживать до 10 мест на всех сеансах. Проверьте «Мои билеты».",
    kk: "Барлық сеансқа жалпы 10 орынға дейін броньдауға болады. «Билеттерім» бөлімін тексеріңіз.",
  },
  "Your booking changed in another tab. Check your seats.": {
    ru: "Заказ изменён в другой вкладке. Проверьте места.",
    kk: "Бронь басқа қойындыда өзгерді. Орындарды тексеріңіз.",
  },
  "Your hold expired. Choose your seats again.": {
    ru: "Срок брони истёк. Выберите места заново.",
    kk: "Бронь мерзімі аяқталды. Орындарды қайта таңдаңыз.",
  },
  "This show has started. Choose another time.": {
    ru: "Сеанс уже начался. Выберите другое время.",
    kk: "Сеанс басталып кетті. Басқа уақыт таңдаңыз.",
  },
  "No response from the server. Retry to check the result.": {
    ru: "Сервер не ответил. Повторите запрос, чтобы проверить результат.",
    kk: "Сервер жауап бермеді. Нәтижені тексеру үшін қайталаңыз.",
  },
  "This booking is unavailable in this browser.": {
    ru: "Этот заказ недоступен в текущем браузере.",
    kk: "Бұл браузерде тапсырыс қолжетімсіз.",
  },
  "Cannot reach the cinema. Check your connection.": {
    ru: "Нет связи с кинотеатром. Проверьте подключение.",
    kk: "Кинотеатрмен байланыс жоқ. Интернетті тексеріңіз.",
  },
  "Science fiction": {
    ru: "Фантастика",
    kk: "Ғылыми фантастика",
  },
  Adventure: {
    ru: "Приключения",
    kk: "Шытырман оқиға",
  },
  Action: {
    ru: "Боевик",
    kk: "Шытырман",
  },
  Drama: {
    ru: "Драма",
    kk: "Драма",
  },
  Romance: {
    ru: "Мелодрама",
    kk: "Мелодрама",
  },
  Comedy: {
    ru: "Комедия",
    kk: "Комедия",
  },
  Animation: {
    ru: "Мультфильм",
    kk: "Мультфильм",
  },
  Thriller: {
    ru: "Триллер",
    kk: "Триллер",
  },
  Mystery: {
    ru: "Детектив",
    kk: "Детектив",
  },
  Film: {
    ru: "Кино",
    kk: "Кино",
  },
  "Beyond the Horizon": {
    ru: "За горизонтом",
    kk: "Көкжиектен әрі",
  },
  Redline: {
    ru: "Красная линия",
    kk: "Қызыл сызық",
  },
  "Summer by the Lake": {
    ru: "Лето у озера",
    kk: "Көл жағасындағы жаз",
  },
  "The Hidden Forest": {
    ru: "Тайный лес",
    kk: "Құпия орман",
  },
  "In the Mist": {
    ru: "В тумане",
    kk: "Тұман ішінде",
  },
  "A crew searching for a new home for humanity follows a mysterious signal to a distant planet.":
    {
      ru: "В поисках нового дома для человечества экипаж летит к далёкой планете, откуда пришёл загадочный сигнал.",
      kk: "Адамзатқа жаңа мекен іздеген экипаж жұмбақ белгі келген алыс ғаламшарға аттанады.",
    },
  "Two brothers race through the streets of Almaty. By sunrise, only one can claim the prize they dreamed of as children.":
    {
      ru: "Два брата гоняют по улицам Алматы. К рассвету только один получит приз, о котором оба мечтали с детства.",
      kk: "Ағайынды екі жігіт Алматы көшелерінде жарысады. Таң атқанда бала күнгі арманына біреуі ғана жетеді.",
    },
  "A chance meeting by the lake gives two old friends a second chance at their last summer together.":
    {
      ru: "Случайная встреча у озера даёт давним друзьям шанс пережить ещё одно лето вместе.",
      kk: "Көл жағасында кездейсоқ кездескен екі дос жазды тағы да бірге өткізуге мүмкіндік алады.",
    },
  "A little panda with a big backpack follows the fireflies to bring the missing stars back to the sky.":
    {
      ru: "Маленькая панда с большим рюкзаком идёт за светлячками, чтобы вернуть на небо пропавшие звёзды.",
      kk: "Үлкен сөмке асынған кішкентай панда жоғалған жұлдыздарды аспанға қайтару үшін жарқырауық қоңыздардың соңынан ереді.",
    },
  "Ten years after an expedition vanished, its radio signal brings a detective back to a mountain town.":
    {
      ru: "Спустя десять лет после исчезновения экспедиции её радиосигнал возвращает следователя в горный городок.",
      kk: "Экспедиция жоғалғаннан кейін он жыл өткенде оның радиосигналын естіген тергеуші таудағы қалаға оралады.",
    },
};
export function translate(language: Language, text: string) {
  return language === "en" ? text : (translations[text]?.[language] ?? text);
}
export function siteMetadata(language: Language) {
  return {
    title: "CineSight — " + translate(language, "Movie tickets in Almaty"),
    description: translate(
      language,
      "Browse movies, check showtimes and preview the view from your seat in 3D.",
    ),
  };
}
