import './ui/styles/base.css';
import './ui/styles/menu.css';
import './ui/styles/build.css';
import './ui/styles/hud.css';
import './ui/styles/results.css';
import { loadPhysics } from '#shared/physics/colliders.js';
import { App } from './App.js';

const app = new App();
loadPhysics().then(() => app.ready());
