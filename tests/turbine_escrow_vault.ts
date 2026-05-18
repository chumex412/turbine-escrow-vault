import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import NodeWallet from "@coral-xyz/anchor/dist/cjs/nodewallet";
import { TurbineEscrowVault } from "../target/types/turbine_escrow_vault";
import {
  Commitment,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
} from "@solana/web3.js";
import { BN } from "bn.js";
import { randomBytes } from "crypto";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  getAssociatedTokenAddressSync,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { SYSTEM_PROGRAM_ID } from "@anchor-lang/core/dist/cjs/native/system";
import { expect } from "chai";

const commitment: Commitment = "confirmed";

describe("turbine_escrow_vault", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .turbineEscrowVault as Program<TurbineEscrowVault>;

  const confirmTxn = async (signature: string) => {
    const latestBlockHash = await provider.connection.getLatestBlockhash();

    await provider.connection.confirmTransaction(
      {
        signature,
        ...latestBlockHash,
      },
      commitment,
    );
  };

  const maker = provider.wallet as NodeWallet;
  const taker = Keypair.generate();

  let mintA: PublicKey;
  let mintB: PublicKey;

  let makerAtaA: PublicKey;
  let makerAtaB: PublicKey;

  let takerAtaA: PublicKey;
  let takerAtaB: PublicKey;

  let vault: PublicKey;

  const seed = new BN(randomBytes(8));

  before(async () => {
    await Promise.all(
      [maker, taker].map(async (user) => {
        const txn = await provider.connection.requestAirdrop(
          user.publicKey,
          10 * LAMPORTS_PER_SOL,
        );

        await confirmTxn(txn);
      }),
    );

    mintA = await createMint(
      provider.connection,
      maker.payer,
      provider.publicKey,
      null,
      6,
    );

    mintB = await createMint(
      provider.connection,
      maker.payer,
      provider.publicKey,
      null,
      6,
    );

    makerAtaA = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        maker.payer,
        mintA,
        provider.publicKey,
      )
    ).address;

    makerAtaB = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        maker.payer,
        mintB,
        provider.publicKey,
      )
    ).address;

    takerAtaA = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        maker.payer,
        mintA,
        taker.publicKey,
      )
    ).address;

    takerAtaB = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        maker.payer,
        mintB,
        taker.publicKey,
      )
    ).address;

    await mintTo(
      provider.connection,
      maker.payer,
      mintA,
      makerAtaA,
      provider.publicKey,
      1000_000_000,
    );

    await mintTo(
      provider.connection,
      maker.payer,
      mintB,
      makerAtaB,
      provider.publicKey,
      1000_000_000,
    );

    await mintTo(
      provider.connection,
      maker.payer,
      mintB,
      takerAtaB,
      provider.publicKey,
      1000_000_000,
    );
  });

  it("Make and Take test case", async () => {
    const initialiMakerAtaBalance =
      await provider.connection.getTokenAccountBalance(makerAtaA);

    const [escrowPda, escrowBump] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("escrow"),
        maker.publicKey.toBuffer(),
        seed.toBuffer("le", 8),
      ],
      program.programId,
    );

    vault = getAssociatedTokenAddressSync(
      mintA,
      escrowPda,
      true,
      TOKEN_PROGRAM_ID,
    );

    const initializeTx = await program.methods
      .initialize(seed, new BN(1_000_000), new BN(1_000_000))
      .accountsStrict({
        maker: maker.publicKey,
        mintA,
        mintB,
        makerAtaA,
        escrow: escrowPda,
        vault,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SYSTEM_PROGRAM_ID,
      })
      .rpc();
    await confirmTxn(initializeTx);

    const vaultBalance = await provider.connection.getTokenAccountBalance(
      vault,
    );

    const finalMakerAtaABalance =
      await provider.connection.getTokenAccountBalance(makerAtaA);

    expect(Number(finalMakerAtaABalance.value.amount)).to.eq(
      Number(initialiMakerAtaBalance.value.amount) -
        Number(vaultBalance.value.amount),
    );

    const initialTakerAtaABalance =
      await provider.connection.getTokenAccountBalance(takerAtaA);

    const tx = await program.methods
      .take()
      .accountsStrict({
        maker: maker.publicKey,
        taker: taker.publicKey,
        mintA,
        mintB,
        makerAtaB,
        takerAtaA,
        takerAtaB,
        escrow: escrowPda,
        vault,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SYSTEM_PROGRAM_ID,
      })
      .signers([taker])
      .rpc();
    await confirmTxn(tx);

    const vaultStateInfo = await provider.connection.getAccountInfo(vault);
    const finalTakerAtaABalance =
      await provider.connection.getTokenAccountBalance(takerAtaA);

    expect(await provider.connection.getBalance(vault)).to.eq(0);

    expect(vaultStateInfo).to.be.null;

    expect(+finalTakerAtaABalance.value.amount).to.be.greaterThan(
      +initialTakerAtaABalance.value.amount,
    );
  });

  it("Make and Refund test case", async () => {
    const [escrowPda, escrowBump] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("escrow"),
        maker.publicKey.toBuffer(),
        seed.toBuffer("le", 8),
      ],
      program.programId,
    );

    vault = getAssociatedTokenAddressSync(
      mintA,
      escrowPda,
      true,
      TOKEN_PROGRAM_ID,
    );

    const initializeTx = await program.methods
      .initialize(seed, new BN(1_000_000), new BN(1_000_000))
      .accountsStrict({
        maker: maker.publicKey,
        mintA,
        mintB,
        makerAtaA,
        escrow: escrowPda,
        vault,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SYSTEM_PROGRAM_ID,
      })
      .rpc();
    await confirmTxn(initializeTx);

    const initialiMakerAtaBalance =
      await provider.connection.getTokenAccountBalance(makerAtaA);

    const refundTx = await program.methods
      .refund()
      .accountsStrict({
        maker: maker.publicKey,
        mintA,
        mintB,
        makerAtaA,
        escrow: escrowPda,
        vault,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SYSTEM_PROGRAM_ID,
      })
      .rpc();
    await confirmTxn(refundTx);

    const vaultStateInfo = await provider.connection.getAccountInfo(vault);

    const finalMakerAtaABalance =
      await provider.connection.getTokenAccountBalance(makerAtaA);

    expect(vaultStateInfo).to.be.null;

    expect(Number(finalMakerAtaABalance.value.amount)).to.greaterThan(
      Number(initialiMakerAtaBalance.value.amount),
    );
  });
});
