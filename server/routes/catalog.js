import { Router } from 'express';

const router = Router();

// Стикерпаки — наборы emoji-стикеров
// Используем большие эмодзи как стикеры (можно потом заменить на свои PNG/WEBP)
const stickerPacks = [
  {
    id: 'classic',
    name: 'Классика',
    stickers: ['😀','😂','🥰','😎','🤔','😢','😡','🤯','🥳','😴','🤗','😇','🙄','😏','🤠','👻']
  },
  {
    id: 'animals',
    name: 'Звери',
    stickers: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔']
  },
  {
    id: 'food',
    name: 'Еда',
    stickers: ['🍕','🍔','🍟','🌭','🥪','🌮','🌯','🍜','🍣','🍱','🍙','🍩','🍪','🎂','🍰','🍦']
  },
  {
    id: 'love',
    name: 'Любовь',
    stickers: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💖','💕','💞','💓','💗','💘','💝']
  },
  {
    id: 'fire',
    name: 'Реакции',
    stickers: ['🔥','💯','✨','⭐','🎉','🎊','💎','👑','🏆','🥇','💪','👏','🙌','👍','👎','🤝']
  }
];

// Подарки — премиум "виртуальные подарки" как в Telegram
const gifts = [
  { id: 'rose',     name: 'Роза',          emoji: '🌹', price: 15,  rarity: 'common' },
  { id: 'cake',     name: 'Тортик',        emoji: '🎂', price: 50,  rarity: 'common' },
  { id: 'teddy',    name: 'Мишка',         emoji: '🧸', price: 100, rarity: 'common' },
  { id: 'champagne',name: 'Шампанское',    emoji: '🍾', price: 250, rarity: 'rare' },
  { id: 'ring',     name: 'Кольцо',        emoji: '💍', price: 500, rarity: 'rare' },
  { id: 'diamond',  name: 'Бриллиант',     emoji: '💎', price: 1000,rarity: 'epic' },
  { id: 'trophy',   name: 'Кубок',         emoji: '🏆', price: 1500,rarity: 'epic' },
  { id: 'rocket',   name: 'Ракета',        emoji: '🚀', price: 2500,rarity: 'epic' },
  { id: 'crown',    name: 'Корона',        emoji: '👑', price: 5000,rarity: 'legendary' },
  { id: 'heart',    name: 'Сердце',        emoji: '💖', price: 75,  rarity: 'common' },
  { id: 'unicorn',  name: 'Единорог',      emoji: '🦄', price: 750, rarity: 'epic' },
  { id: 'star',     name: 'Звезда',        emoji: '⭐', price: 30,  rarity: 'common' }
];

router.get('/stickers', (_, res) => res.json(stickerPacks));
router.get('/gifts', (_, res) => res.json(gifts));

export { gifts, stickerPacks };
export default router;
