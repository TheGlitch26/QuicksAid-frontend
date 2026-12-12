// İstifadəçi tətbiqinin ekranları. Adlar React Navigation-dakı "route name" kimi işləyir.
// label tərcümə açarıdır. fill: true → ekran bütün hündürlüyü özü idarə edir (izləmə xəritəsi kimi).
export const NAV_ITEMS = [
  { screen: 'home', label: 'Ana səhifə', icon: 'home' },
  { screen: 'firstaid', label: 'İlk yardım', icon: 'firstaid' },
  { screen: 'map', label: 'Xəritə', icon: 'map' },
  { screen: 'medications', label: 'Dərmanlar', icon: 'pills' },
  { screen: 'profile', label: 'Profil', icon: 'user' },
  // Menyuda görünmür: SOS göndəriləndə avtomatik açılır.
  { screen: 'track', label: 'Çağırış izləmə', icon: 'route', fill: true, hidden: true, parent: 'home' },
];
