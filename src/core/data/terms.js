// İstifadə şərtləri və məxfilik siyasəti. Uzun hüquqi mətn olduğu üçün açar-tərcümə (t()) əvəzinə
// hər dil üçün ayrıca yazılıb. Versiya dəyişəndə backend istifadəçidən yenidən razılıq istəyə bilər (User.termsVersion).
// DİQQƏT: bu mətn NÜMUNƏdir. İstifadəyə verməzdən əvvəl hüquqşünas yoxlamalıdır.
export const TERMS_VERSION = '2026-12';

const az = {
  title: 'İstifadə şərtləri və məxfilik siyasəti',
  updated: 'Son yenilənmə: dekabr 2026',
  draft: 'Bu mətn nümunədir. Tətbiq istifadəyə verilməzdən əvvəl hüquqşünas tərəfindən yoxlanmalıdır.',
  sections: [
    {
      title: '1. Xidmət nədir',
      body: [
        'RTTTYM təcili tibbi yardım çağırmaq, çağırışın vəziyyətini izləmək və ilk yardım məlumatına baxmaq üçündür.',
        'Tətbiq 103 və 113 xətlərini əvəz etmir. İnternet yoxdursa və ya tətbiq işləmirsə, birbaşa 103 və ya 113 nömrəsinə zəng edin.',
      ],
    },
    {
      title: '2. Hesab',
      body: [
        'Qeydiyyat SİMA və ya şəxsiyyət vəsiqəsi və telefon nömrəsi ilə aparılır. Daxil etdiyiniz məlumatlar doğru olmalıdır.',
        'Hesabınızı başqasına verməyin. Şifrənizin qorunmasına siz cavabdehsiniz.',
      ],
    },
    {
      title: '3. Yalan çağırış',
      body: [
        'Bilərəkdən yalan çağırış başqa xəstəyə gedə biləcək ambulansı yolundan saxlayır. Belə çağırış qanunla məsuliyyət yarada bilər və hesab bloklana bilər.',
      ],
    },
    {
      title: '4. Hansı məlumatları toplayırıq',
      body: [
        'Ad, soyad, doğum tarixi, cins, FİN (yalnız şəxsiyyəti yoxlamaq üçün), telefon nömrəsi.',
        'Məkan — yalnız SOS göndərəndə və çağırış açıq olduğu müddətdə.',
        'Tibbi məlumat (qan qrupu, allergiyalar, xroniki xəstəliklər, qeydlər) — yalnız siz "Tibbi məlumatı paylaş" icazəsi verdikdə çağırışa əlavə olunur.',
        'Çağırışa aid səs qeydi, mesajlar və çağırış tarixçəsi; dərman cədvəli (yalnız sizin cihazınızda xatırlatma üçün).',
      ],
    },
    {
      title: '5. Məlumatı kim görür',
      body: [
        'Çağırışınızı qəbul edən dispetçer, göndərilən ekipaj (həkim) və onlara nəzarət edən müdir.',
        'Ailə üzvləri — yalnız sizin əlavə etdiyiniz və icazə verdiyiniz şəxslər, yalnız çağırışın vəziyyətini görür.',
        'Məlumatlarınız satılmır və reklam üçün istifadə olunmur. Yalnız qanunla tələb olunduqda səlahiyyətli dövlət orqanlarına verilə bilər.',
      ],
    },
    {
      title: '6. Saxlanma və təhlükəsizlik',
      body: [
        'Çağırış qeydləri qanunvericiliyin tələb etdiyi müddət ərzində saxlanılır. Məlumat şifrələnmiş bağlantı ilə ötürülür və işçilərin girişi jurnala yazılır.',
      ],
    },
    {
      title: '7. Hüquqlarınız',
      body: [
        'Məlumatlarınıza baxmaq, onları düzəltmək, tibbi məlumatın paylaşılmasını söndürmək və hesabınızın silinməsini istəmək hüququnuz var ("Profil → Kömək və müraciət").',
        'Fərdi məlumatlarınız Azərbaycan Respublikasının «Fərdi məlumatlar haqqında» Qanununa uyğun emal olunur.',
      ],
    },
    {
      title: '8. Məsuliyyətin həddi',
      body: [
        'Tətbiq diaqnoz qoymur. İlk yardım bələdçisi ümumi məlumatdır və həkim məsləhətini əvəz etmir.',
        'Ambulansın gəlmə vaxtı yol, hava və ekipajların yüklənməsindən asılıdır; tətbiqdə göstərilən vaxt təxminidir. Şəbəkə və GPS xətaları məkanın dəqiqliyinə təsir edə bilər.',
      ],
    },
    {
      title: '9. Dəyişikliklər',
      body: ['Şərtlər dəyişəndə tətbiqdə bildiriş göstəriləcək və lazım olsa razılığınız yenidən soruşulacaq.'],
    },
  ],
};

const en = {
  title: 'Terms of use and privacy policy',
  updated: 'Last updated: December 2026',
  draft: 'This text is a sample. It must be reviewed by a lawyer before the app goes live.',
  sections: [
    { title: '1. What the service is', body: ['RTTTYM is for calling emergency medical help, following the status of a call and reading first-aid guidance.', 'The app does not replace the 103 and 113 lines. If there is no internet or the app is not working, call 103 or 113 directly.'] },
    { title: '2. Account', body: ['You register with SİMA or your ID card and a phone number. The information you enter must be accurate.', 'Do not share your account. You are responsible for keeping your password safe.'] },
    { title: '3. False calls', body: ['A deliberately false call keeps an ambulance from a patient who may need it. Such calls may carry legal liability and the account may be blocked.'] },
    { title: '4. What we collect', body: ['Name, date of birth, gender, FIN (only to verify your identity), phone number.', 'Location — only when you send an SOS and while the call is open.', 'Medical information (blood type, allergies, chronic conditions, notes) — attached to a call only if you allow "Share medical information".', 'Voice notes, messages and call history linked to your calls; your medication schedule (kept on your device for reminders).'] },
    { title: '5. Who sees it', body: ['The dispatcher who takes your call, the crew (doctor) sent to you and the manager who supervises them.', 'Family members — only people you added and allowed, and they see only the status of the call.', 'Your data is not sold or used for advertising. It may be disclosed to competent state authorities only when the law requires it.'] },
    { title: '6. Retention and security', body: ['Call records are kept for the period required by law. Data is sent over encrypted connections and staff access is logged.'] },
    { title: '7. Your rights', body: ['You can view and correct your data, turn off medical sharing and ask for your account to be deleted (Profile → Help and requests).', 'Personal data is processed under the Law of the Republic of Azerbaijan "On Personal Data".'] },
    { title: '8. Limits of liability', body: ['The app does not diagnose. The first-aid guide is general information and does not replace a doctor.', 'Arrival times depend on traffic, weather and crew load; times shown are estimates. Network and GPS errors can affect location accuracy.'] },
    { title: '9. Changes', body: ['When the terms change you will be notified in the app and, if needed, asked to agree again.'] },
  ],
};

const ru = {
  title: 'Условия использования и политика конфиденциальности',
  updated: 'Последнее обновление: декабрь 2026',
  draft: 'Этот текст — образец. Перед запуском приложения его должен проверить юрист.',
  sections: [
    { title: '1. Что это за сервис', body: ['RTTTYM служит для вызова скорой медицинской помощи, отслеживания статуса вызова и просмотра памяток по первой помощи.', 'Приложение не заменяет линии 103 и 113. Если нет интернета или приложение не работает, звоните напрямую на 103 или 113.'] },
    { title: '2. Учётная запись', body: ['Регистрация проходит через SİMA или удостоверение личности и номер телефона. Вводимые данные должны быть достоверными.', 'Не передавайте учётную запись другим. Вы отвечаете за сохранность пароля.'] },
    { title: '3. Ложные вызовы', body: ['Заведомо ложный вызов отвлекает скорую от пациента, которому она может быть нужна. Такой вызов может повлечь ответственность по закону, а учётная запись может быть заблокирована.'] },
    { title: '4. Какие данные мы собираем', body: ['Имя, дата рождения, пол, FİN (только для проверки личности), номер телефона.', 'Местоположение — только при отправке SOS и пока вызов открыт.', 'Медицинские данные (группа крови, аллергии, хронические болезни, заметки) — прикрепляются к вызову только если вы разрешили «Делиться медицинскими данными».', 'Голосовые заметки, сообщения и история вызовов; график лекарств (хранится на вашем устройстве для напоминаний).'] },
    { title: '5. Кто видит данные', body: ['Диспетчер, принявший вызов, направленная бригада (врач) и руководитель, который их контролирует.', 'Члены семьи — только добавленные и разрешённые вами люди, и только статус вызова.', 'Данные не продаются и не используются для рекламы. Они могут быть переданы уполномоченным государственным органам только по требованию закона.'] },
    { title: '6. Хранение и безопасность', body: ['Записи о вызовах хранятся в течение срока, установленного законом. Данные передаются по защищённому соединению, доступ сотрудников журналируется.'] },
    { title: '7. Ваши права', body: ['Вы можете просматривать и исправлять свои данные, отключить передачу медицинских данных и запросить удаление учётной записи (Профиль → Помощь и обращения).', 'Персональные данные обрабатываются в соответствии с Законом Азербайджанской Республики «О персональных данных».'] },
    { title: '8. Ограничение ответственности', body: ['Приложение не ставит диагнозов. Памятка по первой помощи — общая информация и не заменяет врача.', 'Время прибытия зависит от дорог, погоды и загрузки бригад; показанное время ориентировочно. Ошибки сети и GPS могут влиять на точность местоположения.'] },
    { title: '9. Изменения', body: ['При изменении условий в приложении появится уведомление, и при необходимости ваше согласие будет запрошено снова.'] },
  ],
};

const TERMS = { az, en, ru };
export const termsFor = (lang) => TERMS[lang] ?? az;
