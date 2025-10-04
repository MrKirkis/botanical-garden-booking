# Компоненты ботанического сада

## Структура проекта

```
src/
├── components/
│   ├── Header/           # Шапка сайта с навигацией
│   ├── Hero/            # Главный экран
│   ├── Tours/           # Секция экскурсий
│   ├── Gallery/         # Галерея изображений
│   ├── About/           # Секция "О нас"
│   ├── Contacts/        # Контактная информация
│   ├── shared/          # Переиспользуемые компоненты
│   └── index.js         # Экспорт всех компонентов
├── hooks/               # Кастомные хуки
├── utils/               # Утилиты
└── styles/              # Глобальные стили
```

## Основные компоненты

### Header
- **Файлы**: `Header.jsx`, `Header.css`
- **Функции**: Навигация, мобильное меню, логотип
- **Хуки**: `useScroll`, `useNavigation`

### Hero
- **Файлы**: `Hero.jsx`, `Hero.css`
- **Функции**: Главный экран с CTA кнопкой
- **Компоненты**: `Button` (shared)

### Tours
- **Файлы**: `Tours.jsx`, `Tours.css`, `TourCard.jsx`, `TourCard.css`
- **Функции**: Отображение карточек экскурсий
- **Компоненты**: `Container`, `Card`, `Button`

### Gallery
- **Файлы**: `Gallery.jsx`, `Gallery.css`, `GalleryItem.jsx`, `GalleryItem.css`
- **Функции**: Интерактивная галерея с наклонными элементами
- **Компоненты**: `Container`

### About
- **Файлы**: `About.jsx`, `About.css`
- **Функции**: Информация о саде в двух колонках
- **Компоненты**: `Container`

### Contacts
- **Файлы**: `Contacts.jsx`, `Contacts.css`, `ContactInfo.jsx`, `SocialLinks.jsx`
- **Функции**: Контактная информация и социальные сети
- **Компоненты**: `Container`

## Переиспользуемые компоненты (shared)

### Button
- **Варианты**: `primary`, `secondary`, `ghost`, `cta`
- **Размеры**: `small`, `medium`, `large`
- **Пропсы**: `variant`, `size`, `onClick`, `disabled`, `type`

### Card
- **Функции**: Базовая карточка с hover эффектами
- **Пропсы**: `hover`, `className`

### Container
- **Размеры**: `small`, `large`, `full`
- **Функции**: Адаптивный контейнер с отступами
- **Пропсы**: `size`, `className`

## Кастомные хуки

### useScroll
- **Функции**: Отслеживание скролла и активной секции
- **Возвращает**: `{ isScrolled, activeSection }`

### useNavigation
- **Функции**: Управление навигацией и мобильным меню
- **Возвращает**: `{ isMenuOpen, handleNavClick, toggleMenu }`

## Принципы архитектуры

1. **Разделение ответственности**: Каждый компонент отвечает за свою функциональность
2. **Переиспользование**: Общие компоненты вынесены в `shared/`
3. **Изоляция стилей**: CSS файлы рядом с компонентами
4. **Кастомные хуки**: Логика вынесена в отдельные хуки
5. **Композиция**: Сложные компоненты собираются из простых

## Использование

```jsx
import { Header, Hero, Tours, Gallery, About, Contacts } from './components'
import { Button, Card, Container } from './components'

// Или отдельные импорты
import Header from './components/Header/Header'
import Button from './components/shared/Button'
```
