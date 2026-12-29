const form=document.querySelector("#chatForm"),input=document.querySelector("#chatInput"),messages=document.querySelector("#messages");
const replies=[
  [/space|planet|star|moon|galaxy/i,"Space is full of quiet surprises: some of the stars we see are so far away that their light began travelling long before our time."],
  [/challenge|creative|idea|draw|make/i,"Tiny challenge: invent a new constellation, give it a name, and write one sentence about the story behind it."],
  [/inspir|happy|uplift|thought|sad|tired/i,"A small reminder: you don't have to make every moment extraordinary. Sometimes showing up and trying again is already meaningful."],
  [/hello|hi|hey/i,"Hello there. What would you like to explore today?"],
  [/birthday|wish|celebrat/i,"Birthdays are lovely reminders that a person's story keeps unfolding. I hope this next chapter brings good surprises."],
  [/joke|funny/i,"Why did the star apply for a job? It wanted to make a little more space in its schedule."]
];
function addMessage(text,who){const el=document.createElement("article");el.className="message "+who;const stamp=document.createElement("small");stamp.textContent=(who==="user"?"YOU":"ORBIT")+" · JUST NOW";const p=document.createElement("p");p.textContent=text;el.append(stamp,p);messages.append(el);messages.scrollTop=messages.scrollHeight}
function replyTo(text){const found=replies.find(([pattern])=>pattern.test(text));return found?found[1]:"That's an interesting thought. Tell me a little more about it — what part matters most to you?"}
function send(text){const clean=text.trim();if(!clean)return;addMessage(clean,"user");input.value="";window.setTimeout(()=>addMessage(replyTo(clean),"bot"),450)}
form.addEventListener("submit",e=>{e.preventDefault();send(input.value)});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>send(b.dataset.prompt)));
/* REAL AI INTEGRATION:
   Replace replyTo() with a request to your own HTTPS backend.
   Keep provider API keys on the server, never in this public JS file. */