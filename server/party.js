'use strict';
/* Zinzin Party : fichiers du jeu sous /party/. Les salons en ligne viendront ici (étape 7 de party/PLAN.md).
   Le jeu charge aussi des fichiers de /kart/ (pilotes, décors) et /shared/party.js (règles). */
const path = require('path');
module.exports = { http: require('./statique')('/party', path.join(__dirname, '..', 'party')) };
