import './ui/style.css';
import { Game } from './engine/Game.js';
import { loadFigureModel } from './characters/Figure.js';

await loadFigureModel();
const game = new Game(document.getElementById('app'), document.getElementById('ui'));
// Für Debugging in der Browser-Konsole
window.game = game;
