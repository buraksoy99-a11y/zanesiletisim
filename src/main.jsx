import React from 'react';
import {hydrateRoot} from 'react-dom/client';
import App from './App';
import './reactions.css';
import './style.css';
import './chapters.css';

hydrateRoot(document.getElementById('root'), <React.StrictMode><App /></React.StrictMode>);
