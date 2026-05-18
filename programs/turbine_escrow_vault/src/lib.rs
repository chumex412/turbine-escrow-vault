use anchor_lang::prelude::*;

pub mod instructions;
pub mod state;

pub use instructions::*;
pub use state::*;

declare_id!("J6gF6VmdM6RHcRyz4JfgZooueVh445wB4VZQQxHxAMp4");

#[program]
pub mod turbine_escrow_vault {
    use super::*;

    pub fn initialize(
        ctx: Context<Initialize>,
        seed: u64,
        received_amount: u64,
        deposit_amount: u64,
    ) -> Result<()> {
        ctx.accounts.init_escrow(seed, received_amount, ctx.bumps)?;

        ctx.accounts.deposit(deposit_amount)?;
        Ok(())
    }

    pub fn take(ctx: Context<Taker>) -> Result<()> {
        ctx.accounts.deposit()?;

        ctx.accounts.withdraw_and_close()
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        ctx.accounts.refund()
    }
}
