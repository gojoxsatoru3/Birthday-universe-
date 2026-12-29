const letters=[
{title:"For the days ahead",body:"May the next chapter bring new places to discover, new skills to learn, and people who make ordinary days feel special.\\n\\nKeep making room for curiosity. Keep finding reasons to laugh. And when plans change, may you find something good in the unexpected."},
{title:"A collection of little wishes",body:"More sunsets that make you pause.\\nMore songs that become favourites.\\nMore adventures worth retelling.\\nMore quiet moments that feel just right.\\n\\nAnd plenty of reasons to be proud of how far you've come."},
{title:"One thing to remember",body:"You do not need to have everything figured out. There is time to grow, to change direction, to try again and to discover what matters to you.\\n\\nYour story is still being written. Make it a good one."}
];
const grid=document.querySelector("#lettersGrid"),view=document.querySelector("#letterView"),title=document.querySelector("#letterTitle"),body=document.querySelector("#letterBody");
grid.addEventListener("click",e=>{const card=e.target.closest("[data-letter]");if(!card)return;const letter=letters[Number(card.dataset.letter)];title.textContent=letter.title;body.className="paper-body";body.textContent=letter.body;grid.hidden=true;view.hidden=false;window.scrollTo({top:0,behavior:"smooth"})});
document.querySelector("#closeLetter").addEventListener("click",()=>{view.hidden=true;grid.hidden=false;window.scrollTo({top:0,behavior:"smooth"})});
/* Edit the letters array above to personalize the wording before publishing. */