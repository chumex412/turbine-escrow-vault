use anchor_lang::prelude::*;

#[derive(InitSpace)]
#[account(discriminator = 1)]

pub struct Escrow {
    pub maker: Pubkey,
    pub mint_a: Pubkey,
    pub mint_b: Pubkey,
    pub received_amount: u64,
    pub seed: u64,
    pub bump: u8,
}
