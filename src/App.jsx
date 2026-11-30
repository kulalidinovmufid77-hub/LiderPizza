import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { ShoppingBag, Search, Plus, Pencil, Trash2, LogIn, LogOut, X, Upload, Pizza, Menu as MenuIcon, Instagram } from 'lucide-react';

const demoItems = [
  { id:'d1', name:'Пицца Пепперони', description:'Томатный соус, сыр моцарелла, пепперони', price:450, category:'Пицца', image:'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=900&q=85', available:true },
  { id:'d2', name:'Пицца Маргарита', description:'Томатный соус, моцарелла, свежий базилик', price:380, category:'Пицца', image:'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=900&q=85', available:true },
  { id:'d3', name:'Классический бургер', description:'Говяжья котлета, сыр, салат и фирменный соус', price:280, category:'Бургеры', image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&q=85', available:true },
  { id:'d4', name:'Картофель фри', description:'Золотистый картофель с солью', price:130, category:'Закуски', image:'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=900&q=85', available:true },
  { id:'d5', name:'Кола', description:'Прохладительный напиток', price:90, category:'Напитки', image:'https://images.unsplash.com/photo-1629203851122-3726ecdf080e?w=900&q=85', available:true }
];

const categories = [
  'Все',
  'Пицца',
  'Бургеры',
  'Закуски',
  'Напитки',
  'Сеты',
  'Роллы',
  'Суши',
  'Комбо',
  'Шаурма',
  'Хот-доги'
];

function App() {
  const [items, setItems] = useState(demoItems);
  const [category, setCategory] = useState('Все');
  const [search, setSearch] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [editing, setEditing] = useState(null);
  const [formCategory, setFormCategory] = useState('Пицца');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [cart, setCart] = useState([]);
const [cartOpen, setCartOpen] = useState(false);
const [address, setAddress] = useState('');
const [selectedVariants, setSelectedVariants] = useState({});
  const configured = Boolean(supabase);
  console.log('SUPABASE:', supabase);
console.log('CONFIGURED:', configured);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    loadItems();
  }, []);

  async function loadItems() {
    console.log('Начинаю загрузку меню...');

    if (!supabase) {
      console.log('Supabase не подключён');
      return;
    }

    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      console.error('Ошибка загрузки меню:', error);
      setNotice('Ошибка загрузки: ' + error.message);
      return;
    }

    setItems(data.map(item => ({
      ...item,
      image: item.image_url || ''
    })));
  }

  const visible = useMemo(() => items.filter(x =>
    (category === 'Все' || x.category === category) &&
    (x.name || '').toLowerCase().includes(search.toLowerCase()) &&
    x.available !== false
  ), [items, category, search]);

  async function signIn(e) {
    e.preventDefault(); setLoginError('');
    if (!supabase) { setLoginError('Сначала подключите Supabase по инструкции README.'); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError('Не удалось войти. Проверьте email и пароль.');
  }

  async function signOut() { await supabase?.auth.signOut(); setSession(null); }

  
async function saveItem(e) {
  e.preventDefault();

  if (!supabase || !session) {
    setNotice('Для сохранения подключите базу данных и войдите как администратор.');
    return;
  }

  setBusy(true);

  try {
    const form = new FormData(e.currentTarget);
    const file = form.get('photo');
    const isPizza = form.get('category') === 'Пицца';
    const isShawarma = form.get('category') === 'Шаурма';

    let image_url = editing?.image_url || editing?.image || '';

    if (file && file.size > 0) {
      const fileName = `${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from('menu-photos')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: imageData } = supabase.storage
        .from('menu-photos')
        .getPublicUrl(fileName);

      image_url = imageData.publicUrl;
    }

    const record = {
  name: form.get('name').trim(),
  description: form.get('description').trim(),
  price: isPizza
    ? Number(form.get('price_35') || 0)
    : isShawarma
      ? Number(form.get('price_large') || 0)
      : Number(form.get('price')),
  price_35: isPizza ? Number(form.get('price_35') || 0) : null,
  price_40: isPizza ? Number(form.get('price_40') || 0) : null,
  price_large: isShawarma ? Number(form.get('price_large') || 0) : null,
  price_classic: isShawarma ? Number(form.get('price_classic') || 0) : null,
  category: form.get('category'),
  image_url,
  available: true
};

    if (
      !record.name ||
      !Number.isFinite(record.price) ||
      record.price < 0 ||
      (isPizza && (!Number.isFinite(record.price_40) || record.price_40 < 0))
    ) {
      throw new Error('Проверьте название и цены.');
    }

    const result = editing?.id
      ? await supabase.from('menu_items').update(record).eq('id', editing.id)
      : await supabase.from('menu_items').insert(record);

    if (result.error) throw result.error;

    setEditing(null);
    setNotice('Изменения сохранены!');
    await loadItems();

  } catch (err) {
    setNotice(err.message || 'Ошибка сохранения.');
    } finally {
    setBusy(false);
  }
}

async function deleteItem(item) {
    if (!confirm(`Удалить «${item.name}»?`)) return;
    const { error } = await supabase.from('menu_items').delete().eq('id', item.id);
    if (error) setNotice('Не удалось удалить блюдо. Проверьте права администратора.');
    else { setNotice('Блюдо удалено.'); loadItems(); }
  }
  async function moveItem(item, direction) {
  const currentIndex = items.findIndex(x => x.id === item.id);
  const targetIndex = currentIndex + direction;

  if (targetIndex < 0 || targetIndex >= items.length) return;

  const otherItem = items[targetIndex];

  const { error: error1 } = await supabase
    .from('menu_items')
    .update({ sort_order: otherItem.sort_order })
    .eq('id', item.id);

  const { error: error2 } = await supabase
    .from('menu_items')
    .update({ sort_order: item.sort_order })
    .eq('id', otherItem.id);

  if (error1 || error2) {
    setNotice('Не удалось изменить порядок блюд.');
    return;
  }

  await loadItems();
}

  const isDemo = !configured;

const cartTotal = cart.reduce(
  (sum, item) => sum + Number(item.price || 0) * item.quantity,
  0
);

return <div className="app">
    <header className="topbar">
  <a className="brand" href="#">
    <span className="brand-mark"><Pizza size={25}/></span>
    <span>
      LIDER<span className="brand-orange">PIZZA</span>
      <small>ВКУС, КОТОРЫЙ ОБЪЕДИНЯЕТ</small>
    </span>
  </a>

  <div className="header-actions">
    <span className="open-label"><i/> Принимаем заказы</span>

    <a
      href="https://www.instagram.com/lider_pizza.kyzyl.kyia/"
      target="_blank"
      rel="noreferrer"
      className="admin-link"
      style={{ textDecoration: 'none' }}
    >
      <Instagram size={18}/> Instagram
    </a>

    <button className="admin-link" onClick={() => setAdminOpen(true)}>
      <LogIn size={17}/> Для сотрудников
    </button>
  </div>
</header>

    <main>
      <section className="hero">
        <div className="hero-copy"><span className="eyebrow">LIDER PIZZA · МЕНЮ</span><h1>Вкусные моменты<br/><em>начинаются здесь.</em></h1><p>Выбирай любимое — мы приготовим с заботой и свежими ингредиентами.</p><a className="hero-button" href="#menu">Смотреть меню <span>↓</span></a></div>
        <div className="hero-image"><img src="https://images.unsplash.com/photo-1513104890138-7c749659a591?w=1200&q=90" alt="Пицца Lider Pizza"/><div className="hero-sticker">СВЕЖЕЕ<br/>КАЖДЫЙ ДЕНЬ</div></div>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading"><div><span className="eyebrow">ЧТО СЕГОДНЯ ПОПРОБУЕМ?</span><h2>Наше меню</h2></div><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Найти блюдо..."/></div></div>
       <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '20px 0' }}>
  <button
    className="primary-btn"
    onClick={() => setCartOpen(true)}
  >
    🛒 Заказать ({cart.reduce((sum, item) => sum + item.quantity, 0)})
  </button>
</div>

<nav className="categories">
  {categories.map(c => (
    <button
      key={c}
      className={category === c ? 'active' : ''}
      onClick={() => setCategory(c)}
    >
      {c}
    </button>
  ))}
</nav>
        {isDemo && <div className="demo-note">Демонстрационный режим: блюда ниже — примеры. Подключите базу данных, чтобы управлять настоящим меню.</div>}
        <div className="food-grid">{visible.map(item=><article className="food-card" key={item.id}>
          <div className="food-image"><img src={item.image || 'https://placehold.co/700x500?text=Lider+Pizza'} alt={item.name}/><span className="food-tag">{item.category}</span>{session && <button className="edit-float" onClick={()=>setEditing(item)} aria-label="Редактировать"><Pencil size={16}/></button>}</div>
          
<div className="food-info">
  <h3>{item.name}</h3>
  <p>{item.description}</p>

  
<div className="food-bottom">
  <div>
    {item.category === 'Пицца' ? (
      <>
        <strong>Размер пиццы:</strong>
        <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
          {[35, 40].map(size => (
            <button
              key={size}
              className="size-option"
              style={{
                border: '1px solid #ff6b00',
                background:
                  (selectedVariants[item.id] || 35) === size
                    ? '#ff6b00'
                    : 'transparent',
                color: 'white'
              }}
              onClick={() =>
                setSelectedVariants(prev => ({
                  ...prev,
                  [item.id]: size
                }))
              }
            >
              {size} см
            </button>
          ))}
        </div>
        <strong>
          {(selectedVariants[item.id] || 35) === 35
            ? item.price_35 ?? item.price
            : item.price_40} сом
        </strong>
      </>
    ) : item.category === 'Шаурма' ? (
      <>
        <strong>Выбери шаурму:</strong>
        <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
          {['large', 'classic'].map(size => (
            <button
              key={size}
              className="size-option"
              style={{
                border: '1px solid #ff6b00',
                background:
                  (selectedVariants[item.id] || 'large') === size
                    ? '#ff6b00'
                    : 'transparent',
                color: 'white'
              }}
              onClick={() =>
                setSelectedVariants(prev => ({
                  ...prev,
                  [item.id]: size
                }))
              }
            >
              {size === 'large' ? 'Большая' : 'Классическая'}
            </button>
          ))}
        </div>
        <strong>
          {(selectedVariants[item.id] || 'large') === 'large'
            ? item.price_large ?? item.price
            : item.price_classic} сом
        </strong>
      </>
    ) : (
      <strong>{item.price} сом</strong>
    )}
  </div>

  {!session && (
    <button
      className="primary-btn"
      onClick={() => {
        const variant =
          item.category === 'Пицца'
            ? selectedVariants[item.id] || 35
            : item.category === 'Шаурма'
              ? selectedVariants[item.id] || 'large'
              : null;

        const price =
          item.category === 'Пицца'
            ? variant === 35 ? item.price_35 ?? item.price : item.price_40
            : item.category === 'Шаурма'
              ? variant === 'large' ? item.price_large ?? item.price : item.price_classic
              : item.price;

        if (price == null || price === '') {
          setNotice('Цена этого размера не указана');
          return;
        }

        setCart(prev => [
          ...prev,
          {
            ...item,
            price: Number(price),
            variant,
            quantity: 1,
            cartId: `${item.id}-${variant || 'default'}-${Date.now()}`
          }
        ]);

        setNotice('Добавлено в корзину');
      }}
    >
      + В корзину
    </button>
  )}

  {session && (
    <button
      className="delete-btn"
      onClick={() => deleteItem(item)}
      title="Удалить"
    >
      <Trash2 size={16} />
    </button>
  )}
</div>
</div>

</article>)}</div>

        {visible.length===0 && <div className="empty">Ничего не найдено. Попробуйте другое название.</div>}
      </section>
    </main>
    <footer><div className="footer-brand">LIDER<span>PIZZA</span></div><p>Готовим с душой. Для тебя и твоих близких.</p><small>© {new Date().getFullYear()} Lider Pizza</small></footer>

    {adminOpen && <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setAdminOpen(false)}}><section className="admin-modal">
      <button className="close" onClick={()=>setAdminOpen(false)}><X/></button>
      {!session ? <><div className="modal-icon"><LogIn/></div><span className="eyebrow">LIDER PIZZA · ПАНЕЛЬ УПРАВЛЕНИЯ</span><h2>Вход для сотрудников</h2><p className="modal-sub">Войдите, чтобы менять цены, фотографии и позиции меню.</p><form onSubmit={signIn} className="login-form"><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="name@example.com"/></label><label>Пароль<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Ваш пароль"/></label>{loginError && <p className="error">{loginError}</p>}<button className="primary-btn">Войти в панель</button></form>{!configured && <p className="setup-hint">Для входа сначала нужно подключить Supabase. Шаги — в README.</p>}</>
      : <><span className="eyebrow">УПРАВЛЕНИЕ</span><h2>Редактировать меню</h2><p className="modal-sub">Изменения сразу появятся у посетителей сайта.</p><button
  className="primary-btn add-btn"
  onClick={() => {
    setFormCategory('Пицца');
    setEditing({name:'', description:'', price:'', category:'Пицца', image:''});
  }}
><Plus size={18}/> Добавить блюдо</button><div className="admin-list">
  {items.map(item => (
    <div className="admin-row" key={item.id}>
      <img src={item.image} alt="" />
      <div>
        <b>{item.name}</b>
        <small>{item.price} сом</small>
        <small>Порядок: {item.sort_order}</small>
      </div>
      <button onClick={() => moveItem(item, -1)}>
  ↑
</button>
<button onClick={() => moveItem(item, 1)}>
  ↓
</button>
      <button onClick={() => {
  setFormCategory(item.category || 'Пицца');
  setEditing(item);
}}>
  <Pencil size={16}/>
</button>
      <button onClick={() => deleteItem(item)}>
        <Trash2 size={16}/>
      </button>
    </div>
  ))}
</div>
<button className="logout-btn" onClick={signOut}>
  <LogOut size={16}/> Выйти
</button>
</>}
</section></div>}


{editing &&
  <div className="overlay">
    <section className="admin-modal edit-modal">
      <button className="close" onClick={() => setEditing(null)}><X /></button>
      <span className="eyebrow">КАРТОЧКА БЛЮДА</span>
      <h2>{editing.id ? 'Изменить блюдо' : 'Новое блюдо'}</h2>

      <form className="login-form" onSubmit={saveItem}>
        <label>
          Название
          <input name="name" defaultValue={editing.name} required />
        </label>

        <label>
          Описание
          <textarea name="description" defaultValue={editing.description} />
        </label>

        <label>
          Категория
          <select
  name="category"
  value={formCategory}
  onChange={(e) => setFormCategory(e.target.value)}
>
            {categories.filter(x => x !== 'Все').map(x => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>

        {formCategory === 'Пицца' ? (
  <div className="form-split">
    <label>
      Цена 35 см, сом
      <input
        name="price_35"
        type="number"
        min="0"
        defaultValue={editing.price_35 ?? editing.price ?? ''}
        required
      />
    </label>

    <label>
      Цена 40 см, сом
      <input
        name="price_40"
        type="number"
        min="0"
        defaultValue={editing.price_40 ?? ''}
        required
      />
    </label>
  </div>
) : formCategory === 'Шаурма' ? (
  <div className="form-split">
    <label>
      Большая, сом
      <input
        name="price_large"
        type="number"
        min="0"
        defaultValue={editing.price_large ?? ''}
        required
      />
    </label>

    <label>
      Классическая, сом
      <input
        name="price_classic"
        type="number"
        min="0"
        defaultValue={editing.price_classic ?? ''}
        required
      />
    </label>
  </div>
) : (
  <label>
    Цена, сом
    <input
      name="price"
      type="number"
      min="0"
      defaultValue={editing.price ?? ''}
      required
    />
  </label>
)}

        <label className="upload-label">
          <Upload size={18} /> Загрузить новую фотографию
          <input name="photo" type="file" accept="image/*" />
        </label>

        {editing.image && (
          <img className="preview" src={editing.image} alt="Текущая фотография" />
        )}

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Сохраняем...' : 'Сохранить изменения'}

        </button>
      </form>
    </section>
  </div>
}


{cartOpen && (
  <div className="overlay">
    <section className="admin-modal">
      <button
        className="close"
        onClick={() => setCartOpen(false)}
      >
        <X />
      </button>

      <h2>🛒 Моя корзина</h2>

      {cart.length === 0 ? (
        <p>Корзина пока пустая.</p>
      ) : (
        <>
          
{cart.map(item => (
  <div className="admin-row" key={item.cartId || item.id}>
    <img src={item.image} alt="" />

    <div>
      <b>{item.name}</b>
      <small>
        {item.variant === 35 || item.variant === 40
          ? `${item.variant} см`
          : item.variant === 'large'
            ? 'Большая'
            : item.variant === 'classic'
              ? 'Классическая'
              : ''}
        {' — '}
        {item.price} сом × {item.quantity}
      </small>
    </div>

    <button onClick={() =>
      setCart(prev => prev.map(x =>
        (x.cartId || x.id) === (item.cartId || item.id)
          ? { ...x, quantity: x.quantity + 1 }
          : x
      ))
    }>+</button>

    <button onClick={() =>
      setCart(prev => prev
        .map(x =>
          (x.cartId || x.id) === (item.cartId || item.id)
            ? { ...x, quantity: x.quantity - 1 }
            : x
        )
        .filter(x => x.quantity > 0)
      )
    }>−</button>
  </div>
))}


          <h3>Итого: {cartTotal} сом</h3>

{cartTotal >= 2000 && (
  <div style={{
    background: '#242424',
    border: '1px solid #ff6b00',
    borderRadius: '12px',
    padding: '14px',
    marginTop: '12px',
    color: '#ff8a00'
  }}>
    🎁 Поздравляем! Вам положена бесплатная Coca-Cola 1 литр!
  </div>
)}

          <label>
            Адрес доставки
            <input
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Введите ваш адрес"
            />
          </label>

          <a
            className="primary-btn"
            style={{ display: 'block', textAlign: 'center', marginTop: 20 }}
            href={`https://wa.me/996506265265?text=${encodeURIComponent(
              'Здравствуйте! Хочу оформить заказ:\n' +
              cart.map(item =>
  `${item.name}${item.variant === 35 || item.variant === 40
    ? ` (${item.variant} см)`
    : item.variant === 'large'
      ? ' (Большая)'
      : item.variant === 'classic'
        ? ' (Классическая)'
        : ''} — ${item.quantity} шт. × ${item.price} сом`
).join('\n') +
(cartTotal >= 2000
  ? '\n🎁 Бесплатная Coca-Cola 1 л — 1 шт.'
  : '') +
              '\nИтого: ' +
              cartTotal +
              ' сом\nАдрес: ' + address
            )}`}
            target="_blank"
            rel="noreferrer"
            onClick={e => {
              if (!cart.length || !address.trim()) {
                e.preventDefault();
                setNotice('Добавьте товары и укажите адрес');
              }
            }}
          >
            WhatsApp — оформить заказ
          </a>
        </>
      )}
    </section>
  </div>
)}

{notice && (
 
  <div className="toast" onClick={() => setNotice('')}>
    {notice} <X size={15} />
  </div>
)}

</div>;
}

export default App;