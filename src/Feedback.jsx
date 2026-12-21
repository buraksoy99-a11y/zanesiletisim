import React, {useEffect, useRef, useState} from 'react';
import {stores, contact} from './stores';
import Icon from './Icon';
import {prefersReducedMotion} from './motion';
import {Slot} from './Stage';
import {tell} from './stage-state';
import {draft} from './draft';
import {FEEDBACK_ENDPOINT, ratings, topics, COMMENT_MAX, TRAP_FIELD} from './feedback-fields';

function Sent({rating, storeId, doneRef, onAgain}) {
  const from = stores.find(store => store.id === storeId);
  return <div className="fb-done" ref={doneRef} tabIndex={-1} aria-labelledby="fb-done-title">
    <h3 id="fb-done-title">Teşekkürler!</h3>
    {from && <p className="delivery-store"><Icon name="check" />{from.short}</p>}
    <p>{rating <= 2 ? 'Notunuz bize ulaştı. Paylaştığınız için teşekkür ederiz, gereken özeni göstereceğiz.' : 'Görüşünüz bize ulaştı. Yine bekleriz!'}</p>
    <button className="btn btn-ink" type="button" onClick={onAgain}>Yeni geri bildirim</button>
  </div>;
}

export default function Feedback() {
  const formRef = useRef(null), doneRef = useRef(null), refocus = useRef(false);
  const [ready, setReady] = useState(false);
  const [rating, setRating] = useState(null);
  const [preview, setPreview] = useState(null);
  const [storeId, setStoreId] = useState(null);
  const [picked, setPicked] = useState([]);
  const [comment, setComment] = useState('');
  const [state, setState] = useState('idle');

  // Browsers validate natively until hydration; afterwards the page explains a missing rating itself.
  useEffect(() => {
    setReady(true);
    if (!draft) return;
    setRating(draft.rating); setStoreId(draft.storeId); setPicked(draft.picked); setComment(draft.comment);
    formRef.current.elements[TRAP_FIELD].value = draft.trap;
  }, []);
  useEffect(() => {
    if (state === 'sent') {
      doneRef.current.focus({preventScroll:true});
      doneRef.current.scrollIntoView({behavior:prefersReducedMotion() ? 'auto' : 'smooth', block:'center'});
    }
    if (state === 'idle' && refocus.current) { refocus.current = false; formRef.current.querySelector('input[name="puan"]').focus(); }
  }, [state]);

  // The answers stay as they were sent until the reply arrives.
  const locked = state === 'sending';
  const choose = value => {
    if (locked) return;
    setRating(value);
    if (state === 'missing') setState('idle');
  };
  const toggle = topic => !locked && setPicked(list => list.includes(topic) ? list.filter(t => t !== topic) : [...list, topic]);
  const submit = async event => {
    event.preventDefault();
    if (locked) return;
    if (rating === null) {
      setState('missing');
      // Keep the choices clear of the returning header. A smooth focus scroll
      // can otherwise move a radio out from under the first tap on iOS.
      const first = formRef.current.querySelector('input[name="puan"]');
      first.focus({preventScroll:true});
      first.closest('fieldset').scrollIntoView({behavior:'instant', block:'center'});
      return;
    }
    setState('sending');
    const trap = formRef.current.elements[TRAP_FIELD].value;
    try {
      const body = {puan:rating, magaza:storeId, konular:picked, yorum:comment.trim(), ...(trap ? {[TRAP_FIELD]:trap} : {})};
      const response = await fetch(FEEDBACK_ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
      // Only the mail function's own answer counts; a stray page with status 200 does not.
      if (!response.ok || (await response.json()).ok !== true) throw new Error(`HTTP ${response.status}`);
      setState('sent');
    } catch {
      setState('error');
    }
  };
  const again = () => { refocus.current = true; setRating(null); setPreview(null); setStoreId(null); setPicked([]); setComment(''); setState('idle'); };

  const sent = state === 'sent';
  // Hovering previews a rating only while it can still be changed.
  const level = (locked || sent ? null : preview) ?? rating ?? 0;
  // The phone answers with the same reception bars.
  useEffect(() => tell({level, label:sent ? 'Teşekkürler' : level ? ratings[level - 1] : 'Puanınız?', sent}), [level, sent]);
  const question = rating === null || rating === 3 ? 'Neler öne çıktı?' : rating <= 2 ? 'Neyi düzeltelim?' : 'Neyi beğendiniz?';

  return <section className="feedback" id="geribildirim" aria-labelledby="feedback-title">
    <div className="fb-copy">
      <h2 id="feedback-title">Ziyaretiniz nasıldı?</h2>
      {!sent && <p className="fb-note">Memnun kaldığınız ya da eksik gördüğünüz her şeyi kısaca yazabilirsiniz. Görüşleriniz doğrudan bize ulaşıyor.</p>}
      {sent ? <Sent rating={rating} storeId={storeId} doneRef={doneRef} onAgain={again} /> :
      <form ref={formRef} className={`fb-form${locked ? ' is-sending' : ''}`} action={FEEDBACK_ENDPOINT} method="post" noValidate={ready} onSubmit={submit}>
        <input className="fb-trap" type="text" name={TRAP_FIELD} tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <fieldset className={`rate${state === 'missing' ? ' is-missing' : ''}`} aria-describedby={state === 'missing' ? 'fb-missing' : undefined}>
          <legend>Genel olarak nasıldı?</legend>
          <div className="bars" onPointerLeave={() => setPreview(null)}>
            {ratings.map((label, i) => <label key={label} className={`bar${i < level ? ' is-full' : ''}`} style={{'--i':i}} onPointerEnter={event => event.pointerType === 'mouse' && setPreview(i + 1)}>
              <input type="radio" name="puan" value={i + 1} checked={rating === i + 1} onChange={() => choose(i + 1)} required />
              <span className="bar-fill" /><span className="rate-label">{label}</span>
            </label>)}
          </div>
          {state === 'missing' && <p className="fb-alert" id="fb-missing" role="alert">Önce bir puan seçin.</p>}
          {rating !== null && rating <= 2 && <p className="fb-sorry">Yaşadığınız aksaklık için üzgünüz. Dilerseniz hemen arayın, çözelim: <a className="tel" href={contact.phoneHref}>{contact.phone}</a></p>}
        </fieldset>
        <fieldset>
          <legend>Hangi mağazamıza uğradınız?</legend>
          <div className="chip-row">{stores.map(store => <label key={store.id} className="chip">
            <input type="radio" name="magaza" value={store.id} checked={storeId === store.id} onChange={() => !locked && setStoreId(store.id)} /><span className="chip-face">{store.short}</span>
          </label>)}</div>
        </fieldset>
        <fieldset>
          <legend>{question}</legend>
          <div className="chip-row">{topics.map(topic => <label key={topic} className="chip">
            <input type="checkbox" name="konu" value={topic} checked={picked.includes(topic)} onChange={() => toggle(topic)} /><span className="chip-face">{topic}</span>
          </label>)}</div>
        </fieldset>
        <label className="fb-field"><span>Eklemek istediğiniz bir şey var mı?</span>
          <textarea name="yorum" rows={3} maxLength={COMMENT_MAX} readOnly={locked} value={comment} onChange={event => setComment(event.target.value)} placeholder="İsteğe bağlı" />
        </label>
        <button className="btn btn-red fb-send" type="submit" aria-busy={state === 'sending'}><Icon name="send" />{state === 'sending' ? 'Gönderiliyor…' : 'Gönder'}</button>
        {state === 'error' && <p className="fb-alert" role="alert">Gönderilemedi. Bağlantınızı kontrol edip tekrar deneyin ya da bizi arayın: <a href={contact.phoneHref}>{contact.phone}</a></p>}
      </form>}
    </div>
    <Slot id="feedback" />
  </section>;
}
