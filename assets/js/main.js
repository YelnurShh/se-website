// Entry module: loaded on every page.
import { initI18n } from './i18n.js';
import { initNav } from './nav.js';
import { initContact } from './contact.js';

document.documentElement.classList.add('js');
initNav();
initI18n();

const form = document.getElementById('contact-form');
if (form) initContact(form);
