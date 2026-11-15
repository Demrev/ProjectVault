import assert from 'node:assert/strict';
import {money,CURRENCY} from '../src/currency.js';
assert.equal(CURRENCY,'PHP');
assert.equal(money(1250.5),'₱1,250.50');
assert.equal(money(0),'₱0.00');
assert.equal(money(1250,{compact:true}),'₱1,250');
console.log('Philippine peso formatting checks passed.');
