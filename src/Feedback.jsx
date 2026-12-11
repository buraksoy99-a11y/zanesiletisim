import React, {useEffect, useRef, useState} from 'react';
import {stores, contact} from './stores';
import Icon from './Icon';
import {prefersReducedMotion} from './motion';
import Sculpture from './Sculpture';
import Face from './Face';
import {FEEDBACK_ENDPOINT, ratings, topics, COMMENT_MAX, TRAP_FIELD} from './feedback-fields';

const StepNumber = ({n}) => <span className="fb-num" aria-hidden="true"><span>{n}</span><Icon name="check" /></span>;

function Sent({rating, storeId, doneRef, onAgain}) {
  const from = stores.find(store => store.id === storeId);
  return <div className="fb-done" ref={doneRef} tabIndex={-1} aria-labelledby="fb-done-title">
    <img className="delivered" src="/art/note.webp" width="580" height="438" alt="" />
    {from && <p className="delivery-store"><Icon name="check" />{from.short}</p>}
    <h3 id="fb-done-title" className="fb-thanks">Teşekkürler!</h3>
    <p className="fb-done-note">{rating <= 2 ? 'Notunuz bize ulaştı. Paylaştığınız için teşekkür ederiz, gereken özeni göstereceğiz.' : 'Görüşünüz bize ulaştı. Yine bekleriz!'}</p>
    <button className="btn btn-primary" type="button" onClick={onAgain}>Yeni geri bildirim</button>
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
  const [burst, setBurst] = useState(0);

  // Browsers validate natively until hydration; afterwards the page explains a missing rating itself.
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (state === 'sent') {
      doneRef.current.focus({preventScroll:true});
      doneRef.current.scrollIntoView({behavior:prefersReducedMotion() ? 'auto' : 'smooth', block:'center'});
    }
    if (state === 'idle' && refocus.current) { refocus.current = false; formRef.current.querySelector('input[name="puan"]').focus(); }
  }, [state]);

  const choose = value => {
    if (value === 5 && rating !== 5) setBurst(count => count + 1);
    setRating(value);
    if (state === 'missing') setState('idle');
  };
  const toggle = topic => setPicked(list => list.includes(topic) ? list.filter(t => t !== topic) : [...list, topic]);
  const submit = async event => {
    event.preventDefault();
    if (state === 'sending') return;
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
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setState('sent');
    } catch {
      setState('error');
    }
  };
  const again = () => { refocus.current = true; setRating(null); setStoreId(null); setPicked([]); setComment(''); setState('idle'); };

  const sent = state === 'sent';
  const mood = sent ? (rating >= 3 ? 5 : 3) : preview ?? rating ?? 'idle';
  const question = rating === null || rating === 3 ? 'Neler öne çıktı?' : rating <= 2 ? 'Neyi düzeltelim?' : 'Neyi beğendiniz?';

  return <section className="feedback" id="geribildirim" aria-labelledby="feedback-title">
    <div className="wrap chapter">
      <div className="fb-intro">
        <p className="kicker"><Icon name="chat" />Geri bildirim</p>
        <h2 id="feedback-title">Ziyaretiniz <span>nasıldı?</span></h2>
        <p className="fb-note">Memnun kaldığınız ya da eksik gördüğünüz her şeyi kısaca yazabilirsiniz. Görüşleriniz doğrudan bize ulaşıyor.</p>
        <Sculpture scene="mood">
          <Face mood={mood} burst={burst} wink={sent && rating >= 3} hearts={sent && rating >= 4} />
        </Sculpture>
      </div>
      {sent ? <Sent rating={rating} storeId={storeId} doneRef={doneRef} onAgain={again} /> :
      <form ref={formRef} className="fb-form glass" action={FEEDBACK_ENDPOINT} method="post" noValidate={ready} onSubmit={submit}>
        <input className="fb-trap" type="text" name={TRAP_FIELD} tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <ol className="fb-steps">
          <li className={`fb-step${rating !== null ? ' is-done' : ''}`}>
            <StepNumber n={1} />
            <fieldset className={`rate${state === 'missing' ? ' is-missing' : ''}`} aria-describedby={state === 'missing' ? 'fb-missing' : undefined}>
              <legend className="fb-q">Genel olarak nasıldı?</legend>
              <div className="rate-line">
                {ratings.map((label, i) => <label key={label} className="rate-stop" onPointerEnter={() => setPreview(i + 1)} onPointerLeave={() => setPreview(null)}>
                  <input type="radio" name="puan" value={i + 1} checked={rating === i + 1} onChange={() => choose(i + 1)} required />
                  <span className="rate-marker">
                    <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      {i === 4 ? <path d="M8 13q2-4 4 0m8 0q2-4 4 0" /> : <path strokeWidth="3.5" d="M10 12v1m12-1v1" />}
                      <path d={['M9 24q7-10 14 0','M10 23q6-6 12 0','M10 21h12','M10 20q6 7 12 0','M8 19q8 12 16 0'][i]} />
                    </svg>
                  </span>
                  <span className="rate-label">{label}</span>
                </label>)}
              </div>
              {state === 'missing' && <p className="fb-alert" id="fb-missing" role="alert">Önce bir puan seçin.</p>}
              {rating !== null && rating <= 2 && <p className="fb-sorry">Yaşadığınız aksaklık için üzgünüz. Dilerseniz hemen arayın, çözelim: <a href={contact.phoneHref}>{contact.phone}</a></p>}
            </fieldset>
          </li>
          <li className={`fb-step${storeId ? ' is-done' : ''}`}>
            <StepNumber n={2} />
            <fieldset>
              <legend className="fb-q">Hangi mağazamıza uğradınız?</legend>
              <div className="chip-row">{stores.map(store => <label key={store.id} className="chip">
                <input type="radio" name="magaza" value={store.id} checked={storeId === store.id} onChange={() => setStoreId(store.id)} />
                <span className="chip-face">{store.short}</span>
              </label>)}</div>
            </fieldset>
          </li>
          <li className={`fb-step${picked.length ? ' is-done' : ''}`}>
            <StepNumber n={3} />
            <fieldset>
              <legend className="fb-q" key={question}>{question}</legend>
              <div className="chip-row">{topics.map(topic => <label key={topic} className="chip chip-topic">
                <input type="checkbox" name="konu" value={topic} checked={picked.includes(topic)} onChange={() => toggle(topic)} />
                <span className="chip-face"><Icon name="toggle" />{topic}</span>
              </label>)}</div>
            </fieldset>
          </li>
          <li className={`fb-step${comment.trim() ? ' is-done' : ''}`}>
            <StepNumber n={4} />
            <label className="fb-field">
              <span className="fb-q">Eklemek istediğiniz bir şey var mı?</span>
              <textarea name="yorum" rows={3} maxLength={COMMENT_MAX} value={comment} onChange={event => setComment(event.target.value)} placeholder="İsteğe bağlı" />
            </label>
          </li>
          <li className={`fb-step fb-last${state === 'sending' ? ' is-done' : ''}`}>
            <button className="btn btn-primary fb-send" type="submit" aria-busy={state === 'sending'}><Icon name="send" />{state === 'sending' ? 'Gönderiliyor…' : 'Gönder'}</button>
            {state === 'error' && <p className="fb-alert" role="alert">Gönderilemedi. Bağlantınızı kontrol edip tekrar deneyin ya da bizi arayın: <a href={contact.phoneHref}>{contact.phone}</a></p>}
          </li>
        </ol>
      </form>}
    </div>
  </section>;
}
