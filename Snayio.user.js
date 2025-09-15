// ==UserScript==
// @name         Snay.io Mobile Customizable Action Sequence (Transparent Mobile Button)
// @namespace    http://tampermonkey.net/
// @version      2.2
// @description  Mobile-first: map splits to mobile buttons (Quad -> x16), add transparent mobile sequence button (white border). Keeps keyboard fallback and configurable sequences/delay.
// @author       You
// @match        https://www.snay.io/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // ---------- state ----------
    let intervalId = null;
    let holdIntervalId = null;
    let inputFocused = false;
    let macroSpeed = localStorage.getItem('macroSpeed') ? parseInt(localStorage.getItem('macroSpeed')) : 1000;
    let macroDelay = localStorage.getItem('macroDelay') ? parseInt(localStorage.getItem('macroDelay')) : 500;
    let macroKey = localStorage.getItem('macroKey') || "E";
    let splitKey = localStorage.getItem('splitKey') || " ";
    let doubleSplitKey = localStorage.getItem('doubleSplitKey') || "2";
    let quadSplitKey = localStorage.getItem('quadSplitKey') || "Q";
    let sequenceTriggerKey = localStorage.getItem('sequenceTriggerKey') || "F";

    // ---------- mapping (explicit) ----------
    const actionToMobileButton = {
        'Macro': '#macroBtn',
        'Split': '#splitBtn',
        'Double Split': '#doubleBtn',
        'Quad Split': '#x16Btn'
    };

    // ---------- helpers for synthetic keyboard/pointer events ----------
    function inferCodeForKey(key) {
        if (!key) return '';
        if (key === ' ') return 'Space';
        if (/^[a-zA-Z]$/.test(key)) return 'Key' + key.toUpperCase();
        if (/^[0-9]$/.test(key)) return 'Digit' + key;
        return key;
    }

    function makeKeyEvent(type, key) {
        const code = inferCodeForKey(key);
        try {
            return new KeyboardEvent(type, { key: key, code: code, bubbles: true, cancelable: true });
        } catch (e) {
            const ev = document.createEvent('Event');
            ev.initEvent(type, true, true);
            ev.key = key;
            ev.code = code;
            return ev;
        }
    }

    function makePointerEvent(type) {
        try {
            return new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch' });
        } catch (e) {
            const ev = new Event(type, { bubbles: true, cancelable: true });
            return ev;
        }
    }

    // ---------- action performers ----------
    function performActionDown(action) {
        if (action === 'Pause') return;

        const btnSelector = actionToMobileButton[action];
        if (btnSelector) {
            const el = document.querySelector(btnSelector);
            if (el) {
                try { el.dispatchEvent(makePointerEvent('pointerdown')); } catch (e) {}
            }
        }

        if (action === 'Macro') window.dispatchEvent(makeKeyEvent('keydown', macroKey));
        else if (action === 'Split') window.dispatchEvent(makeKeyEvent('keydown', splitKey));
        else if (action === 'Double Split') window.dispatchEvent(makeKeyEvent('keydown', doubleSplitKey));
        else if (action === 'Quad Split') window.dispatchEvent(makeKeyEvent('keydown', quadSplitKey));
    }

    function performActionUp(action) {
        if (action === 'Pause') return;

        const btnSelector = actionToMobileButton[action];
        if (btnSelector) {
            const el = document.querySelector(btnSelector);
            if (el) {
                try { el.dispatchEvent(makePointerEvent('pointerup')); } catch (e) {}
                try { el.click(); } catch (e) {}
            }
        }

        if (action === 'Macro') window.dispatchEvent(makeKeyEvent('keyup', macroKey));
        else if (action === 'Split') window.dispatchEvent(makeKeyEvent('keyup', splitKey));
        else if (action === 'Double Split') window.dispatchEvent(makeKeyEvent('keyup', doubleSplitKey));
        else if (action === 'Quad Split') window.dispatchEvent(makeKeyEvent('keyup', quadSplitKey));
    }

    // ---------- sequence execution ----------
    function performSequenceOnce(sequence) {
        if (!sequence) return;
        const parts = sequence.split('->').map(p => p.trim()).filter(Boolean);
        parts.forEach((action, idx) => {
            setTimeout(() => { if (action!=='Pause') performActionDown(action); }, idx*macroDelay);
            setTimeout(() => { if (action!=='Pause') performActionUp(action); }, (idx+1)*macroDelay);
        });
    }

    function startHoldingSequence(sequence) {
        if (!sequence) return;
        stopHoldingSequence();
        performSequenceOnce(sequence);
        holdIntervalId = setInterval(() => performSequenceOnce(sequence), macroSpeed);
    }

    function stopHoldingSequence() {
        if (holdIntervalId) { clearInterval(holdIntervalId); holdIntervalId=null; }
    }

    // ---------- mod menu ----------
    let menuContainer = null;
    let sequenceSelector = null;
    let delayInput = null;

    function createModMenu() {
        const modMenu = document.getElementById('modmenu');
        if (modMenu) createSettingsMenu(modMenu);
        else setTimeout(createModMenu, 500);
    }

    function createSettingsMenu(modMenu) {
        if (document.getElementById('mobileSequenceModMenu')) return;

        menuContainer = document.createElement('div');
        menuContainer.id = 'mobileSequenceModMenu';
        menuContainer.style.borderStyle = "solid";
        menuContainer.style.borderColor = "yellowgreen";
        menuContainer.style.borderWidth = "0.1vw";
        menuContainer.style.width = "100%";
        menuContainer.innerHTML = `
            <li style="display:flex;align-items:center;">
                <img src="/assets/img/Splitx4_Macro.png" style="width:3vw;height:3vw;">
                <span style="font-size:1.5vw;margin-left:0.5vw;color:white;">Custom Macro Sequence (Mobile)</span>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Choose Sequence:</span>
                <select id="sequenceSelector" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;">
                    <option value="Macro">Macro</option>
                    <option value="Split">Split</option>
                    <option value="Double Split">Double Split</option>
                    <option value="Quad Split">Quad Split</option>
                    <option value="Macro -> Macro -> Quad Split -> Pause -> Macro">Macro -> Macro -> Quad Split -> Pause -> Macro</option>
                    <option value="Macro -> Quad Split -> Pause -> Double Split -> Pause -> Macro">Macro -> Quad Split -> Pause -> Double Split -> Pause -> Macro</option>
                    <option value="Macro -> Pause -> Quad Split -> Pause -> Macro -> Double Split">Macro -> Pause -> Quad Split -> Pause -> Macro -> Double Split</option>
                </select>
            </li>
            <!-- Keyboard keys -->
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Macro Key:</span>
                <button id="macroKeyButton" style="margin-left:0.5vw;padding:0.5vw;font-size:1vw;background:green;color:white;border:none;cursor:pointer;">${macroKey}</button>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Split Key:</span>
                <button id="splitKeyButton" style="margin-left:0.5vw;padding:0.5vw;font-size:1vw;background:green;color:white;border:none;cursor:pointer;">${splitKey}</button>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Double Split Key:</span>
                <button id="doubleSplitKeyButton" style="margin-left:0.5vw;padding:0.5vw;font-size:1vw;background:green;color:white;border:none;cursor:pointer;">${doubleSplitKey}</button>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Quad Split Key:</span>
                <button id="quadSplitKeyButton" style="margin-left:0.5vw;padding:0.5vw;font-size:1vw;background:green;color:white;border:none;cursor:pointer;">${quadSplitKey}</button>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Trigger Sequence Key (keyboard):</span>
                <button id="sequenceTriggerKeyButton" style="margin-left:0.5vw;padding:0.5vw;font-size:1vw;background:blue;color:white;border:none;cursor:pointer;">${sequenceTriggerKey}</button>
            </li>
            <!-- Delay -->
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <span style="font-size:1.2vw;color:white;">Macro Delay (ms):</span>
                <input type="number" id="delayInput" value="${macroDelay}" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;width:5vw;">
            </li>
            <!-- Custom button controls -->
            <li style="display:flex;align-items:center;width:90%;margin-top:10px;">
                <input type="checkbox" id="customBtnEnabled" style="margin-right:0.5vw;">
                <span style="font-size:1.2vw;color:white;">Enable Custom Mobile Button</span>
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:5px;">
                <span style="font-size:1.2vw;color:white;">Button Width (vw):</span>
                <input type="number" id="customBtnWidth" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;width:5vw;" value="6">
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:5px;">
                <span style="font-size:1.2vw;color:white;">Button Height (vw):</span>
                <input type="number" id="customBtnHeight" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;width:5vw;" value="6">
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:5px;">
                <span style="font-size:1.2vw;color:white;">Bottom Position (vw):</span>
                <input type="number" id="customBtnBottom" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;width:5vw;" value="8">
            </li>
            <li style="display:flex;align-items:center;width:90%;margin-top:5px;">
                <span style="font-size:1.2vw;color:white;">Right Position (vw):</span>
                <input type="number" id="customBtnRight" style="margin-left:0.5vw;font-size:1vw;padding:0.5vw;width:5vw;" value="10">
            </li>
        `;
        modMenu.appendChild(menuContainer);

        sequenceSelector = document.getElementById('sequenceSelector');
        const storedSeq = localStorage.getItem('selectedSequence');
        if (storedSeq) {
            for (let i = 0; i < sequenceSelector.options.length; i++) {
                if (sequenceSelector.options[i].value === storedSeq) {
                    sequenceSelector.selectedIndex = i;
                    break;
                }
            }
        }
        sequenceSelector.addEventListener('change', () => {
            localStorage.setItem('selectedSequence', sequenceSelector.value);
        });

        delayInput = document.getElementById('delayInput');
        delayInput.addEventListener('input', () => {
            const v = parseInt(delayInput.value);
            if (!Number.isNaN(v) && v >= 0) { macroDelay = v; localStorage.setItem('macroDelay', macroDelay); }
        });

        // key buttons
        const keyButtons = [
            ['macroKeyButton', 'Macro', macroKey],
            ['splitKeyButton', 'Split', splitKey],
            ['doubleSplitKeyButton', 'Double Split', doubleSplitKey],
            ['quadSplitKeyButton', 'Quad Split', quadSplitKey],
            ['sequenceTriggerKeyButton', 'Sequence Trigger', sequenceTriggerKey]
        ];
        keyButtons.forEach(([id, name, value]) => {
            const btn = document.getElementById(id);
            btn.addEventListener('click', function() {
                const nk = prompt(`Enter a new key for ${name}:`, value);
                if (nk) {
                    const keyVar = name==='Macro' ? 'macroKey': name==='Split'?'splitKey':name==='Double Split'?'doubleSplitKey':name==='Quad Split'?'quadSplitKey':'sequenceTriggerKey';
                    window[keyVar] = nk.toUpperCase();
                    localStorage.setItem(keyVar, window[keyVar]);
                    this.innerText = window[keyVar];
                }
            });
        });

        // ---------- custom button controls ----------
        const checkbox = document.getElementById('customBtnEnabled');
        const widthInput = document.getElementById('customBtnWidth');
        const heightInput = document.getElementById('customBtnHeight');
        const bottomInput = document.getElementById('customBtnBottom');
        const rightInput = document.getElementById('customBtnRight');

        if (localStorage.getItem('customBtnEnabled') === 'true') checkbox.checked = true;

        function updateCustomButton() {
            const btn = document.getElementById('customSeqBtn');
            if (!btn) return;
            btn.style.width = widthInput.value + 'vw';
            btn.style.height = heightInput.value + 'vw';
            btn.style.bottom = bottomInput.value + 'vw';
            btn.style.right = rightInput.value + 'vw';
        }

        checkbox.addEventListener('change', () => {
            localStorage.setItem('customBtnEnabled', checkbox.checked);
            if (checkbox.checked) { addCustomMobileButton(); updateCustomButton(); }
            else { const btn = document.getElementById('customSeqBtn'); if(btn) btn.remove(); }
        });
        [widthInput,heightInput,bottomInput,rightInput].forEach(inp => {
            inp.addEventListener('input', ()=> { localStorage.setItem(inp.id, inp.value); updateCustomButton(); });
        });

        ['customBtnWidth','customBtnHeight','customBtnBottom','customBtnRight'].forEach(id=>{
            const v = localStorage.getItem(id); if(v) document.getElementById(id).value=v;
        });

        if(checkbox.checked) { addCustomMobileButton(); updateCustomButton(); }
    }

    createModMenu();

    // ---------- custom mobile button ----------
    function addCustomMobileButton() {
        if(document.getElementById('customSeqBtn')) return;

        const mobileStuff = document.getElementById('mobileStuff') || (()=>{ const d=document.createElement('div');d.id='mobileStuff';d.style.position='fixed';d.style.bottom='0';d.style.right='0';d.style.zIndex='1';document.body.appendChild(d); return d;})();
        const customBtn = document.createElement('button');
        customBtn.id = 'customSeqBtn';
        customBtn.title='Custom Sequence';
        customBtn.style.borderRadius='50%';
        customBtn.style.border='0.35vw solid rgba(255,255,255,0.95)';
        customBtn.style.background='transparent';
        customBtn.style.position='fixed';
        customBtn.style.zIndex='3';
        customBtn.style.cursor='pointer';
        customBtn.style.backdropFilter='blur(2px)';
        customBtn.style.boxSizing='border-box';
        customBtn.style.padding='0';
        customBtn.innerHTML='<div style="width:40%;height:40%;border-radius:50%;background:rgba(255,255,255,0.06);margin:auto;margin-top:30%;"></div>';
        document.body.appendChild(customBtn);

        customBtn.addEventListener('pointerdown',(ev)=>{
            ev.preventDefault();
            const seq = (sequenceSelector && sequenceSelector.value) ? sequenceSelector.value : (localStorage.getItem('selectedSequence') || 'Macro');
            performSequenceOnce(seq);
            startHoldingSequence(seq);
        });
        customBtn.addEventListener('pointerup', (ev)=>{ ev.preventDefault(); stopHoldingSequence(); });
        customBtn.addEventListener('pointercancel', stopHoldingSequence);
        customBtn.addEventListener('pointerleave', stopHoldingSequence);
        window.addEventListener('touchend', stopHoldingSequence,{passive:true});
    }

    if(document.body) addCustomMobileButton();
    else { window.addEventListener('load', addCustomMobileButton); setTimeout(addCustomMobileButton,1000); }

    // ---------- bind existing mobile buttons ----------
    function bindExistingMobileButtons() {
        Object.entries(actionToMobileButton).forEach(([action, selector])=>{
            const el=document.querySelector(selector);
            if(!el) return;
            if(el.dataset.mobileBound) return;
            el.dataset.mobileBound='1';
            el.addEventListener('pointerdown',(e)=>{ e.preventDefault(); performActionDown(action); setTimeout(()=>performActionUp(action),macroDelay); });
            el.addEventListener('pointerup',(e)=>{ e.preventDefault(); performActionUp(action); });
            el.addEventListener('pointercancel',(e)=>{ performActionUp(action); });
        });
    }

    bindExistingMobileButtons();
    setTimeout(bindExistingMobileButtons,1000);
    setTimeout(bindExistingMobileButtons,3000);
})();
