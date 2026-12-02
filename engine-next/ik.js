// IK damped least-squares helpers; original arithmetic and damping preserved.
function ikSolve3(J,e){const A=Array.from({length:3},(_,i)=>Array.from({length:4},(_,j)=>j===3?e[i]:J.reduce((v,c)=>v+c[i]*c[j],i===j?4:0)));for(let i=0;i<3;i++){const d=A[i][i];for(let j=i;j<4;j++)A[i][j]/=d;for(let k=0;k<3;k++)if(k!==i){const d=A[k][i];for(let j=i;j<4;j++)A[k][j]-=d*A[i][j];}}return A;}
function ikSolve2(J,ex,ey){let aa=.8,bb=0,dd=.8;for(const [x,y] of J){aa+=x*x;bb+=x*y;dd+=y*y}const det=aa*dd-bb*bb,u=(dd*ex-bb*ey)/det,v=(aa*ey-bb*ex)/det;return [u,v];}
