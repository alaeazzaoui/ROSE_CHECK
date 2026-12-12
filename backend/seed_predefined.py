import re
from pathlib import Path

import psycopg

env = Path(".env").read_text(encoding="utf-8")
url = re.search(r"^DATABASE_URL=(.+)$", env, re.M).group(1).strip().strip('"')

ANSWERS = [
    # ---------- Signes d'alerte ----------
    ("alert_sign", "fr",
     "Ce que vous décrivez mérite l'avis d'un professionnel de santé. Je ne peux pas poser de "
     "diagnostic, et beaucoup de changements du sein sont bénins, mais il est important de ne pas "
     "attendre. Prenez rendez-vous rapidement avec un médecin ou un centre de santé pour un examen "
     "clinique. Vous pouvez aussi consulter la section centres de RoseCheck pour trouver un lieu "
     "près de vous."),
    ("alert_sign", "en",
     "What you describe deserves a health professional's opinion. I cannot make a diagnosis, and "
     "many breast changes are benign, but it is important not to wait. Please book an appointment "
     "soon with a doctor or a health centre for a clinical examination. You can also check the "
     "centres section of RoseCheck to find a place near you."),
    ("alert_sign", "ar",
     "ما تصفينه يستحق استشارة مختص في الصحة. لا يمكنني تقديم تشخيص، وكثير من التغيرات في الثدي "
     "تكون حميدة، لكن من المهم عدم الانتظار. يرجى حجز موعد قريبا مع طبيب أو مركز صحي لإجراء "
     "فحص سريري. يمكنك أيضا الاطلاع على قسم المراكز في RoseCheck للعثور على مركز قريب منك."),
    # ---------- Urgence ----------
    ("urgent", "fr",
     "Votre message évoque une situation qui peut être urgente. Appelez dès maintenant les secours : "
     "SAMU 141 ou Protection civile 15 au Maroc, ou rendez-vous aux urgences les plus proches. "
     "Si une personne est avec vous, demandez-lui de vous accompagner. Je ne peux pas évaluer "
     "votre situation à distance."),
    ("urgent", "en",
     "Your message describes a situation that may be urgent. Call emergency services now: SAMU 141 "
     "or Civil Protection 15 in Morocco, or go to the nearest emergency department. If someone is "
     "with you, ask them to come with you. I cannot assess your situation remotely."),
    ("urgent", "ar",
     "رسالتك تشير إلى حالة قد تكون مستعجلة. اتصلي الآن بالإسعاف: SAMU على الرقم 141 أو الوقاية "
     "المدنية على الرقم 15 في المغرب، أو توجهي إلى أقرب قسم للمستعجلات. إذا كان معك شخص، اطلبي "
     "منه مرافقتك. لا يمكنني تقييم حالتك عن بعد."),
    # ---------- Détresse ----------
    ("distress", "fr",
     "Je suis navré que vous traversiez un moment aussi difficile. Vous n'êtes pas seule : parlez-en "
     "dès aujourd'hui à une personne de confiance ou à un professionnel de santé. Si vous pensez à "
     "vous faire du mal ou si vous êtes en danger immédiat, appelez le 141 (SAMU) ou rendez-vous "
     "aux urgences les plus proches."),
    ("distress", "en",
     "I am sorry you are going through such a difficult moment. You are not alone: please talk to a "
     "person you trust or to a health professional today. If you are thinking of harming yourself "
     "or are in immediate danger, call 141 (SAMU) or go to the nearest emergency department."),
    ("distress", "ar",
     "يؤسفني أنك تمرين بلحظة صعبة إلى هذا الحد. لست وحدك: تحدثي اليوم مع شخص تثقين به أو مع مختص "
     "في الصحة. إذا كنت تفكرين في إيذاء نفسك أو كنت في خطر مباشر، فاتصلي بالرقم 141 (SAMU) أو "
     "توجهي إلى أقرب قسم للمستعجلات."),
    # ---------- Hors sujet ----------
    ("out_of_scope", "fr",
     "Je peux seulement répondre aux questions sur la prévention et le dépistage du cancer du sein : "
     "auto-examen, signes d'alerte, mammographie, classification BI-RADS et centres d'orientation. "
     "Pour toute autre question, je ne suis pas en mesure de vous aider."),
    ("out_of_scope", "en",
     "I can only answer questions about breast cancer prevention and screening: self-examination, "
     "warning signs, mammography, BI-RADS classification and referral centres. For any other "
     "question, I am not able to help."),
    ("out_of_scope", "ar",
     "يمكنني فقط الإجابة عن الأسئلة المتعلقة بالوقاية من سرطان الثدي والكشف المبكر عنه: الفحص "
     "الذاتي، علامات الإنذار، التصوير الشعاعي للثدي، تصنيف BI-RADS ومراكز التوجيه. بالنسبة لأي "
     "سؤال آخر، لا يمكنني مساعدتك."),
]

with psycopg.connect(url) as conn:
    for situation, language, body in ANSWERS:
        conn.execute(
            """INSERT INTO rag.predefined_answers (situation, language, body)
               SELECT %s, %s, %s
               WHERE NOT EXISTS (
                 SELECT 1 FROM rag.predefined_answers WHERE situation = %s AND language = %s)""",
            (situation, language, body, situation, language),
        )
    for row in conn.execute(
        "SELECT situation, language, status FROM rag.predefined_answers ORDER BY situation, language"
    ):
        print(row)