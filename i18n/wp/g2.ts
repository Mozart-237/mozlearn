import type { Lang } from '../lang';

// Textes du lot g2 (tutorat, classes virtuelles, mentorat). Mêmes clés en fr/en/ar/pt.
const fr = {
  wp_g2: {
    hubTutorsTitle: 'Tutorat', hubTutorsSub: 'Annuaire de tuteurs, séances, messages',
    hubClassTitle: 'Classes virtuelles', hubClassSub: 'Cours en direct et replays',
    hubMentorTitle: 'Mentorat', hubMentorSub: 'Être accompagné par un ancien admis',
    sim: 'Mode simulation : aucun serveur n’est connecté. Aucun tuteur n’est affiché et rien n’est confirmé.',
    back: 'Retour', errTitle: 'Une erreur est survenue', errBody: 'Réessaie dans un instant.', nc: 'Non communiqué',
    stRequested: 'Demandée, en attente de confirmation', stConfirmed: 'Confirmée par le serveur', stCancelled: 'Annulée', stCompleted: 'Terminée', stQueued: 'En attente d’envoi', stSent: 'Envoyé',
    errNeedProfile: 'Choisis un pseudonyme et accepte les règles dans Communauté d’abord.', errGuardian: 'Compte mineur : l’accord d’un parent est nécessaire pour le tutorat.', errMinorMentor: 'Le rôle de mentor est réservé aux adultes.',
    errPast: 'Choisis un créneau dans le futur.', errOverlap: 'Ce créneau chevauche une autre séance de ton calendrier.', errNoBooking: 'Tu peux écrire à un tuteur seulement après avoir demandé une séance avec lui.',
    errNotCompleted: 'Tu peux noter un tuteur seulement après une séance terminée.', errDuplicate: 'Déjà enregistré.', errInvalid: 'Vérifie les champs saisis.',
    hTitle: 'Tutorat', hIntro: 'Trouve un tuteur, demande une séance, garde tout dans ton calendrier.', hTutors: 'Annuaire de tuteurs', hBookings: 'Mes séances', hClass: 'Classes virtuelles', hMentor: 'Mentorat',
    hPay: 'Paiement sécurisé avec séquestre et litiges : pas encore disponible. Aucun paiement n’est possible dans l’application.', hFiles: 'Partage de fichiers : pas encore disponible.',
    dTitle: 'Annuaire de tuteurs', dFilter: 'Matière', dEmpty: 'Aucun tuteur pour l’instant', dEmptyBody: 'L’annuaire est fourni par le serveur MozLearn. Il est vide tant que le service n’est pas connecté.', dRefresh: 'Actualiser',
    dVerified: 'Vérifié', dUnverified: 'Non vérifié', dRate: 'Tarif : {r}', dRating: 'Note : {a} / 5 ({n} avis)', dNoRating: 'Pas encore d’avis',
    tTitle: 'Tuteur', tNotFound: 'Tuteur introuvable', tVerifyNote: 'Le statut « Vérifié » est attribué par MozLearn après contrôle des diplômes et une séance d’essai notée ; tu ne peux pas le modifier.', tBio: 'Présentation',
    tBook: 'Demander une séance', tDate: 'Date (AAAA-MM-JJ)', tTime: 'Heure (HH:MM)', tDuration: 'Durée (minutes)', tSubject: 'Matière', tTrial: 'Séance d’essai', tRequest: 'Envoyer la demande', tRequested: 'Demande enregistrée, en attente d’envoi et de confirmation.',
    tMessages: 'Messages', tNoMessages: 'Aucun message pour l’instant', tMsgField: 'Ton message', tSend: 'Envoyer', tMsgQueued: 'Message en attente d’envoi.', tSafety: 'Ne partage ni numéro, ni e-mail, ni lien : ces messages sont refusés.',
    bTitle: 'Mes séances', bEmpty: 'Aucune séance demandée', bCancel: 'Annuler', bDone: 'Marquer terminée', bReview: 'Noter le tuteur', bRatingLabel: 'Note de 1 à 5', bComment: 'Commentaire (facultatif)', bSendReview: 'Envoyer l’avis', bReviewed: 'Avis enregistré, en attente d’envoi.', bDoneNote: 'Une séance ne peut être terminée qu’après confirmation par le serveur et une fois l’heure passée.', bMine: 'Mon avis : {r} / 5',
    cTitle: 'Classes virtuelles', cIntro: 'Cours en direct à faible consommation de données.', cUnavailable: 'Non disponible', cUnavailableBody: 'Les cours en direct exigent un service audio/vidéo qui n’est pas encore connecté. Rien n’est simulé ici.', cMode: 'Mode d’économie de données préféré', cAudio: 'Audio seulement', cText: 'Texte seulement', cVideo: 'Vidéo basse qualité', cModeNote: 'Ta préférence est mémorisée et sera appliquée quand les classes seront disponibles.',
    cReplays: 'Replays téléchargeables', cNoReplays: 'Aucun replay pour l’instant', cReplaysNote: 'Les replays seront proposés comme des paquets téléchargeables lorsque le service sera connecté.',
    mTitle: 'Mentorat', mIntro: 'Le jumelage est une demande déclarative : un ancien admis est associé à toi par MozLearn, pas choisi ici.', mRole: 'Mon rôle', mMentee: 'Je cherche un mentor', mMentor: 'Je suis ancien admis et veux être mentor',
    mExam: 'Concours visé', mSubject: 'Matière (facultatif)', mNote: 'Message (facultatif)', mSend: 'Envoyer la demande', mQueued: 'Demande enregistrée, en attente de jumelage.', mEmpty: 'Aucune demande de mentorat', mMatched: 'Jumelé avec {p}', mWaiting: 'En attente de jumelage par le serveur', mCancel: 'Annuler la demande',
    mMentorNote: 'Le statut d’ancien admis est déclaratif : il n’est pas vérifié.', mCancelled: 'Annulée',
  },
};

export type Wp_G2Messages = typeof fr;

const en: Wp_G2Messages = {
  wp_g2: {
    hubTutorsTitle: 'Tutoring', hubTutorsSub: 'Tutor directory, sessions, messages',
    hubClassTitle: 'Virtual classes', hubClassSub: 'Live lessons and replays',
    hubMentorTitle: 'Mentoring', hubMentorSub: 'Be guided by a past successful candidate',
    sim: 'Simulation mode: no server is connected. No tutor is shown and nothing is confirmed.',
    back: 'Back', errTitle: 'Something went wrong', errBody: 'Try again in a moment.', nc: 'Not provided',
    stRequested: 'Requested, waiting for confirmation', stConfirmed: 'Confirmed by the server', stCancelled: 'Cancelled', stCompleted: 'Completed', stQueued: 'Waiting to send', stSent: 'Sent',
    errNeedProfile: 'Choose a pseudonym and accept the rules in Community first.', errGuardian: 'Minor account: a parent’s approval is required for tutoring.', errMinorMentor: 'The mentor role is for adults only.',
    errPast: 'Pick a time slot in the future.', errOverlap: 'This slot overlaps another session in your calendar.', errNoBooking: 'You can message a tutor only after requesting a session with them.',
    errNotCompleted: 'You can rate a tutor only after a completed session.', errDuplicate: 'Already saved.', errInvalid: 'Check the fields you entered.',
    hTitle: 'Tutoring', hIntro: 'Find a tutor, request a session, keep everything in your calendar.', hTutors: 'Tutor directory', hBookings: 'My sessions', hClass: 'Virtual classes', hMentor: 'Mentoring',
    hPay: 'Secure payment with escrow and disputes: not available yet. No payment is possible in the app.', hFiles: 'File sharing: not available yet.',
    dTitle: 'Tutor directory', dFilter: 'Subject', dEmpty: 'No tutors yet', dEmptyBody: 'The directory is provided by the MozLearn server. It stays empty until the service is connected.', dRefresh: 'Refresh',
    dVerified: 'Verified', dUnverified: 'Not verified', dRate: 'Rate: {r}', dRating: 'Rating: {a} / 5 ({n} reviews)', dNoRating: 'No reviews yet',
    tTitle: 'Tutor', tNotFound: 'Tutor not found', tVerifyNote: 'The “Verified” status is granted by MozLearn after checking diplomas and a rated trial session; you cannot change it.', tBio: 'About',
    tBook: 'Request a session', tDate: 'Date (YYYY-MM-DD)', tTime: 'Time (HH:MM)', tDuration: 'Duration (minutes)', tSubject: 'Subject', tTrial: 'Trial session', tRequest: 'Send request', tRequested: 'Request saved, waiting to be sent and confirmed.',
    tMessages: 'Messages', tNoMessages: 'No messages yet', tMsgField: 'Your message', tSend: 'Send', tMsgQueued: 'Message waiting to send.', tSafety: 'Do not share numbers, e-mails or links: such messages are refused.',
    bTitle: 'My sessions', bEmpty: 'No session requested', bCancel: 'Cancel', bDone: 'Mark completed', bReview: 'Rate the tutor', bRatingLabel: 'Rating from 1 to 5', bComment: 'Comment (optional)', bSendReview: 'Send review', bReviewed: 'Review saved, waiting to send.', bDoneNote: 'A session can be completed only after the server confirmed it and its time has passed.', bMine: 'My review: {r} / 5',
    cTitle: 'Virtual classes', cIntro: 'Live lessons designed for low data use.', cUnavailable: 'Not available', cUnavailableBody: 'Live lessons need an audio/video service that is not connected yet. Nothing is simulated here.', cMode: 'Preferred data-saving mode', cAudio: 'Audio only', cText: 'Text only', cVideo: 'Low-quality video', cModeNote: 'Your preference is saved and will apply when classes become available.',
    cReplays: 'Downloadable replays', cNoReplays: 'No replays yet', cReplaysNote: 'Replays will be offered as downloadable packs once the service is connected.',
    mTitle: 'Mentoring', mIntro: 'Matching is a declarative request: MozLearn pairs you with a past successful candidate; you do not pick one here.', mRole: 'My role', mMentee: 'I am looking for a mentor', mMentor: 'I passed before and want to mentor',
    mExam: 'Target exam', mSubject: 'Subject (optional)', mNote: 'Message (optional)', mSend: 'Send request', mQueued: 'Request saved, waiting for matching.', mEmpty: 'No mentoring request', mMatched: 'Matched with {p}', mWaiting: 'Waiting for matching by the server', mCancel: 'Cancel request',
    mMentorNote: 'The past-candidate status is self-declared: it is not verified.', mCancelled: 'Cancelled',
  },
};

const pt: Wp_G2Messages = {
  wp_g2: {
    hubTutorsTitle: 'Tutoria', hubTutorsSub: 'Diretório de tutores, sessões, mensagens',
    hubClassTitle: 'Aulas virtuais', hubClassSub: 'Aulas em direto e replays',
    hubMentorTitle: 'Mentoria', hubMentorSub: 'Ser acompanhado por um antigo aprovado',
    sim: 'Modo simulação: nenhum servidor ligado. Nenhum tutor é mostrado e nada é confirmado.',
    back: 'Voltar', errTitle: 'Ocorreu um erro', errBody: 'Tenta de novo dentro de instantes.', nc: 'Não comunicado',
    stRequested: 'Pedida, à espera de confirmação', stConfirmed: 'Confirmada pelo servidor', stCancelled: 'Cancelada', stCompleted: 'Concluída', stQueued: 'À espera de envio', stSent: 'Enviado',
    errNeedProfile: 'Escolhe primeiro um pseudónimo e aceita as regras em Comunidade.', errGuardian: 'Conta de menor: é necessário o acordo de um encarregado para a tutoria.', errMinorMentor: 'O papel de mentor é reservado a adultos.',
    errPast: 'Escolhe um horário no futuro.', errOverlap: 'Este horário sobrepõe-se a outra sessão do teu calendário.', errNoBooking: 'Só podes escrever a um tutor depois de pedir uma sessão com ele.',
    errNotCompleted: 'Só podes avaliar um tutor depois de uma sessão concluída.', errDuplicate: 'Já registado.', errInvalid: 'Verifica os campos preenchidos.',
    hTitle: 'Tutoria', hIntro: 'Encontra um tutor, pede uma sessão, guarda tudo no teu calendário.', hTutors: 'Diretório de tutores', hBookings: 'As minhas sessões', hClass: 'Aulas virtuais', hMentor: 'Mentoria',
    hPay: 'Pagamento seguro com caução e litígios: ainda indisponível. Nenhum pagamento é possível na aplicação.', hFiles: 'Partilha de ficheiros: ainda indisponível.',
    dTitle: 'Diretório de tutores', dFilter: 'Disciplina', dEmpty: 'Nenhum tutor por agora', dEmptyBody: 'O diretório é fornecido pelo servidor MozLearn. Fica vazio enquanto o serviço não estiver ligado.', dRefresh: 'Atualizar',
    dVerified: 'Verificado', dUnverified: 'Não verificado', dRate: 'Preço: {r}', dRating: 'Nota: {a} / 5 ({n} avaliações)', dNoRating: 'Ainda sem avaliações',
    tTitle: 'Tutor', tNotFound: 'Tutor não encontrado', tVerifyNote: 'O estado «Verificado» é atribuído pela MozLearn após controlo de diplomas e uma sessão de ensaio avaliada; não o podes alterar.', tBio: 'Apresentação',
    tBook: 'Pedir uma sessão', tDate: 'Data (AAAA-MM-DD)', tTime: 'Hora (HH:MM)', tDuration: 'Duração (minutos)', tSubject: 'Disciplina', tTrial: 'Sessão de ensaio', tRequest: 'Enviar pedido', tRequested: 'Pedido guardado, à espera de envio e confirmação.',
    tMessages: 'Mensagens', tNoMessages: 'Nenhuma mensagem por agora', tMsgField: 'A tua mensagem', tSend: 'Enviar', tMsgQueued: 'Mensagem à espera de envio.', tSafety: 'Não partilhes números, e-mails nem links: essas mensagens são recusadas.',
    bTitle: 'As minhas sessões', bEmpty: 'Nenhuma sessão pedida', bCancel: 'Cancelar', bDone: 'Marcar concluída', bReview: 'Avaliar o tutor', bRatingLabel: 'Nota de 1 a 5', bComment: 'Comentário (opcional)', bSendReview: 'Enviar avaliação', bReviewed: 'Avaliação guardada, à espera de envio.', bDoneNote: 'Uma sessão só pode ser concluída depois de confirmada pelo servidor e de a hora passar.', bMine: 'A minha avaliação: {r} / 5',
    cTitle: 'Aulas virtuais', cIntro: 'Aulas em direto pensadas para pouco consumo de dados.', cUnavailable: 'Indisponível', cUnavailableBody: 'As aulas em direto exigem um serviço de áudio/vídeo ainda não ligado. Nada é simulado aqui.', cMode: 'Modo preferido de poupança de dados', cAudio: 'Só áudio', cText: 'Só texto', cVideo: 'Vídeo de baixa qualidade', cModeNote: 'A tua preferência fica guardada e será aplicada quando as aulas estiverem disponíveis.',
    cReplays: 'Replays descarregáveis', cNoReplays: 'Ainda sem replays', cReplaysNote: 'Os replays serão oferecidos como pacotes descarregáveis quando o serviço estiver ligado.',
    mTitle: 'Mentoria', mIntro: 'O emparelhamento é um pedido declarativo: a MozLearn associa-te a um antigo aprovado; não o escolhes aqui.', mRole: 'O meu papel', mMentee: 'Procuro um mentor', mMentor: 'Fui aprovado e quero ser mentor',
    mExam: 'Concurso visado', mSubject: 'Disciplina (opcional)', mNote: 'Mensagem (opcional)', mSend: 'Enviar pedido', mQueued: 'Pedido guardado, à espera de emparelhamento.', mEmpty: 'Nenhum pedido de mentoria', mMatched: 'Emparelhado com {p}', mWaiting: 'À espera de emparelhamento pelo servidor', mCancel: 'Cancelar pedido',
    mMentorNote: 'O estado de antigo aprovado é declarativo: não é verificado.', mCancelled: 'Cancelado',
  },
};

const ar: Wp_G2Messages = {
  wp_g2: {
    hubTutorsTitle: 'الدروس الخصوصية', hubTutorsSub: 'دليل المدرّسين والحصص والرسائل',
    hubClassTitle: 'الفصول الافتراضية', hubClassSub: 'دروس مباشرة وإعادات',
    hubMentorTitle: 'الإرشاد', hubMentorSub: 'رافقك أحد الناجحين السابقين',
    sim: 'وضع المحاكاة: لا يوجد خادم متصل. لا يُعرض أي مدرّس ولا يتم تأكيد أي شيء.',
    back: 'رجوع', errTitle: 'حدث خطأ', errBody: 'أعد المحاولة بعد قليل.', nc: 'غير متوفر',
    stRequested: 'مطلوبة، في انتظار التأكيد', stConfirmed: 'مؤكدة من الخادم', stCancelled: 'ملغاة', stCompleted: 'منتهية', stQueued: 'في انتظار الإرسال', stSent: 'تم الإرسال',
    errNeedProfile: 'اختر أولاً اسماً مستعاراً ووافق على القواعد في «المجتمع».', errGuardian: 'حساب قاصر: يلزم موافقة ولي الأمر للدروس الخصوصية.', errMinorMentor: 'دور المرشد مخصص للبالغين فقط.',
    errPast: 'اختر موعداً في المستقبل.', errOverlap: 'هذا الموعد يتداخل مع حصة أخرى في تقويمك.', errNoBooking: 'لا يمكنك مراسلة مدرّس إلا بعد طلب حصة معه.',
    errNotCompleted: 'لا يمكنك تقييم مدرّس إلا بعد حصة منتهية.', errDuplicate: 'تم الحفظ من قبل.', errInvalid: 'تحقق من الحقول المدخلة.',
    hTitle: 'الدروس الخصوصية', hIntro: 'ابحث عن مدرّس واطلب حصة واحتفظ بكل شيء في تقويمك.', hTutors: 'دليل المدرّسين', hBookings: 'حصصي', hClass: 'الفصول الافتراضية', hMentor: 'الإرشاد',
    hPay: 'الدفع الآمن مع الضمان والنزاعات: غير متاح بعد. لا يمكن إجراء أي دفع في التطبيق.', hFiles: 'مشاركة الملفات: غير متاحة بعد.',
    dTitle: 'دليل المدرّسين', dFilter: 'المادة', dEmpty: 'لا يوجد مدرّسون حالياً', dEmptyBody: 'يوفر خادم MozLearn هذا الدليل. يبقى فارغاً حتى يتم ربط الخدمة.', dRefresh: 'تحديث',
    dVerified: 'موثّق', dUnverified: 'غير موثّق', dRate: 'السعر: {r}', dRating: 'التقييم: {a} / 5 ({n} تقييم)', dNoRating: 'لا توجد تقييمات بعد',
    tTitle: 'مدرّس', tNotFound: 'المدرّس غير موجود', tVerifyNote: 'تمنح MozLearn صفة «موثّق» بعد فحص الشهادات وحصة تجريبية مقيَّمة؛ لا يمكنك تعديلها.', tBio: 'نبذة',
    tBook: 'طلب حصة', tDate: 'التاريخ (سنة-شهر-يوم)', tTime: 'الوقت (ساعة:دقيقة)', tDuration: 'المدة (دقائق)', tSubject: 'المادة', tTrial: 'حصة تجريبية', tRequest: 'إرسال الطلب', tRequested: 'تم حفظ الطلب، في انتظار الإرسال والتأكيد.',
    tMessages: 'الرسائل', tNoMessages: 'لا توجد رسائل حالياً', tMsgField: 'رسالتك', tSend: 'إرسال', tMsgQueued: 'الرسالة في انتظار الإرسال.', tSafety: 'لا تشارك أرقاماً أو بريداً أو روابط: تُرفض هذه الرسائل.',
    bTitle: 'حصصي', bEmpty: 'لا توجد حصص مطلوبة', bCancel: 'إلغاء', bDone: 'تحديد كمنتهية', bReview: 'تقييم المدرّس', bRatingLabel: 'تقييم من 1 إلى 5', bComment: 'تعليق (اختياري)', bSendReview: 'إرسال التقييم', bReviewed: 'تم حفظ التقييم، في انتظار الإرسال.', bDoneNote: 'لا تنتهي الحصة إلا بعد تأكيد الخادم ومرور وقتها.', bMine: 'تقييمي: {r} / 5',
    cTitle: 'الفصول الافتراضية', cIntro: 'دروس مباشرة مصممة لاستهلاك قليل للبيانات.', cUnavailable: 'غير متاح', cUnavailableBody: 'تتطلب الدروس المباشرة خدمة صوت/فيديو غير متصلة بعد. لا شيء يُحاكى هنا.', cMode: 'وضع توفير البيانات المفضل', cAudio: 'صوت فقط', cText: 'نص فقط', cVideo: 'فيديو منخفض الجودة', cModeNote: 'يُحفظ تفضيلك وسيُطبَّق عند توفر الفصول.',
    cReplays: 'إعادات قابلة للتنزيل', cNoReplays: 'لا توجد إعادات بعد', cReplaysNote: 'ستُقدَّم الإعادات كحزم قابلة للتنزيل عند ربط الخدمة.',
    mTitle: 'الإرشاد', mIntro: 'الإقران طلب تصريحي: تربطك MozLearn بأحد الناجحين السابقين، ولا تختاره هنا.', mRole: 'دوري', mMentee: 'أبحث عن مرشد', mMentor: 'نجحت سابقاً وأريد أن أكون مرشداً',
    mExam: 'المسابقة المستهدفة', mSubject: 'المادة (اختياري)', mNote: 'رسالة (اختياري)', mSend: 'إرسال الطلب', mQueued: 'تم حفظ الطلب، في انتظار الإقران.', mEmpty: 'لا توجد طلبات إرشاد', mMatched: 'تم الإقران مع {p}', mWaiting: 'في انتظار الإقران من الخادم', mCancel: 'إلغاء الطلب',
    mMentorNote: 'صفة الناجح السابق تصريحية وغير موثّقة.', mCancelled: 'ملغى',
  },
};

export const wp_g2Messages: Record<Lang, Wp_G2Messages> = { fr, en, ar, pt };
