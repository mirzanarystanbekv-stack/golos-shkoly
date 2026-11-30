export const demoCode = 'DEAD-BEEF-CAFE-0001';

const examples = [
  ['tech','Проектор в тестовом кабинете теряет сигнал при подключении ноутбука.','215','active','Техник проверит кабель и разъём на следующей перемене.',''],
  ['idea','Предлагаю провести школьный обмен книгами в библиотеке.','','new','',''],
  ['food','На тестовом макете меню не подписаны напитки.','','resolved','Добавили подписи к напиткам в меню.',''],
  ['room','На верхней полке тестового шкафа шатается крепление.','312','active','Передали заявку ответственному за кабинет.',''],
  ['other','В демозоне потерялся указатель к библиотеке.','','resolved','Установили указатель возле лестницы.',''],
  ['tech','У тестового компьютера не работает кнопка включения.','204','new','',''],
  ['room','Повторное тестовое обращение по креплению шкафа.','312','rejected','','По этой проблеме уже есть обращение, его рассматривают.'],
  ['idea','Добавить доску с анонсами школьных кружков.','','active','Согласовываем место для доски.',''],
  ['food','На учебном стенде плохо видно часы работы столовой.','','new','',''],
  ['other','Запрос тестовой информации вне задач школы.','','rejected','','Запрос выходит за рамки школьного сервиса.'],
];

export async function seedDemoReports(db) {
  const base = Date.UTC(2026, 10, 26, 8);
  await db.batch(examples.map(([category, message, room, status, reply, reason], index) => {
    const code = 'DEAD-BEEF-CAFE-' + String(index + 1).padStart(4, '0');
    const created = base - index * 26 * 60_000;
    return db.prepare(`INSERT OR IGNORE INTO reports
      (code, category, message, room, status, reply, reason, created, updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(code, category, message, room, status, reply, reason, created, created);
  }));
}
